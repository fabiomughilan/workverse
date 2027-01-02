import { Client, DefaultSocket, Session, WebSocketAdapterText } from '@heroiclabs/nakama-js'
import { templateById } from '../maps/templates'
import type { TeamLayout } from '../maps/teamLayout'
import type { StudioLayout } from '../studio/layout'

// Rooms record their map and team in the match label. Rooms made before maps existed have none.
function labelField<F extends 'mapId' | 'teamId' | 'public'>(label: string | undefined, field: F): (F extends 'public' ? boolean : string) | undefined {
  try {
    return JSON.parse(label ?? '{}')[field]
  } catch {
    return undefined
  }
}

function parsePayload<T>(payload: unknown, fallback: T): T {
  if (payload === null || payload === undefined) return fallback
  if (typeof payload === 'object') return payload as T
  try { return JSON.parse(payload as string) } catch { return fallback }
}
import { IComputer, IOfficeState, IPlayer, IWhiteboard } from '../../../types/IOfficeState'
import { IRoomData } from '../../../types/Rooms'
import { ItemType } from '../../../types/Items'
import { ChosenStatus, DEFAULT_STATUS, shownStatus } from '../utils/status'
import WebRTC from '../web/WebRTC'
import { phaserEvents, Event } from '../events/EventCenter'
import type { MeetingZone } from '../scenes/MeetingZones'
import store from '../stores'
import { setSessionId, setPlayerNameMap, removePlayerNameMap, setMyStatus, setMyJobTitle, setSavedProfile, setCurrentZone, setPlayerStatus, setPlayerStatusNote, setPlayerJobTitle, setPlayerUserId, removePlayerData, SavedProfile } from '../stores/UserStore'
import { setLobbyJoined, setJoinedRoomData, setAvailableRooms } from '../stores/RoomStore'
import { loadChatMessages, pushChatMessage, pushPlayerJoinedMessage, pushPlayerLeftMessage } from '../stores/ChatStore'
import { addToast } from '../stores/ToastStore'
import { DeskOwners, setDeskOwners } from '../stores/DeskStore'
import { notifyMessage } from '../utils/notify'
import { Meeting, setMeetingRoom, setMeetings } from '../stores/MeetingStore'
import { sanitizeId } from '../util'
import { setWhiteboardUrls } from '../stores/WhiteboardStore'
import type { MeetingItem } from '../utils/meetings'
import { claimOffice, OFFICE_OPEN_ELSEWHERE } from './OfficeClaim'
import Alerts from './Alerts'
import Calls from './Calls'
import { setAuthStatus, setMyTeams, setReconnecting, setCurrentTeam, MyTeam, TeamRole, TeamSummary } from '../stores/AccountStore'
import {
  ChannelEntry, ChatItem, ConversationInfo, Quote, STARTER_CHANNELS, channelsStorageKey, ensureConversation, readChannelList,
  receiveMessage, removeMessage, roomKey, roomTarget, setActiveConversation, setChannelId, setChatMemory, setHistory, setTeamChannels, toggleReaction, updateMessage,
} from '../stores/MessagesStore'
import { keepChatMemory, readChatMemory } from '../utils/chatMemory'
import { directMessageInfo, readContacts, rememberContact } from '../utils/directMessages'

function toChatItem(m: any): ChatItem {
  let content: any = m.content ?? {}
  if (typeof content === 'string') {
    try { content = JSON.parse(content) } catch { content = { text: content } }
  }
  return {
    id: m.message_id,
    senderId: m.sender_id,
    name: content.name || m.username || 'Someone',
    text: String(content.text ?? ''),
    createdAt: Date.parse(m.create_time) || Date.now(),
    reactions: content.reactions,
    replyTo: content.replyTo,
    edited: content.edited === true,
  }
}

// What a chat message on the server is about.
const MESSAGE_NEW = 0
const MESSAGE_CHANGED = 1
const MESSAGE_REMOVED = 2
// Nakama tells you with this notification that somebody opened a direct message with you.
const DIRECT_MESSAGE_OPENED = -1
const HISTORY_PAGE = 50
const MAX_DIRECT_CHATS = 60

// Nakama names a direct message after both people, in order.
function directChannelId(a: string, b: string) {
  return `4.${a < b ? `${a}.${b}` : `${b}.${a}`}.`
}

const OpCode = {
  UPDATE_PLAYER: 0,
  UPDATE_PLAYER_NAME: 1,
  READY_TO_CONNECT: 2,
  DISCONNECT_STREAM: 3,
  CONNECT_TO_COMPUTER: 4,
  DISCONNECT_FROM_COMPUTER: 5,
  STOP_SCREEN_SHARE: 6,
  CONNECT_TO_WHITEBOARD: 7,
  DISCONNECT_FROM_WHITEBOARD: 8,
  VIDEO_CONNECTED: 9,
  ADD_CHAT_MESSAGE: 10,
  SEND_ROOM_DATA: 11,
  UPDATE_STATUS: 12,
  UPDATE_JOB_TITLE: 13,
  // Sent with { to }; the server answers both people with { from, to, blocked }.
  WAVE: 14,
  // Sent with { deskId }, or null to give up the desk; the server answers everyone with DESKS.
  CLAIM_DESK: 15,
  // Sent with { roomId, mic, camera, screen, board } to join a room's meeting or change what I share in
  // it, or { roomId: null } to leave; the server answers everyone with MEETINGS.
  MEETING: 16,
  // Sent with { to } when I decline or cancel a call; the server passes it on as DISCONNECT_STREAM.
  END_CALL: 17,
  FULL_STATE: 50,
  PLAYER_ADDED: 51,
  PLAYER_REMOVED: 52,
  PLAYER_UPDATED: 53,
  // Positions of every player that moved since the last server tick
  SNAPSHOT: 60,
  DESKS: 61,
  MEETINGS: 62,
  COMPUTER_USER_ADDED: 54,
  COMPUTER_USER_REMOVED: 55,
  WHITEBOARD_USER_ADDED: 56,
  WHITEBOARD_USER_REMOVED: 57,
  CHAT_MESSAGE_ADDED: 58,
} as const

const SERVER_HOST = import.meta.env.VITE_NAKAMA_HOST ?? 'localhost'
const SERVER_PORT = import.meta.env.VITE_NAKAMA_PORT ?? '7350'
const SERVER_KEY  = import.meta.env.VITE_NAKAMA_KEY  ?? 'workverse-server-key'
const USE_SSL = window.location.protocol === 'https:'

function getDeviceId(): string {
  let id = localStorage.getItem('nakama_device_id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('nakama_device_id', id)
  }
  return id
}

// Turns the part of an email before the @ into a readable name, e.g. jane.doe -> Jane Doe.
function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 40)
}

function decode(data: string | Uint8Array): any {
  if (typeof data === 'string') return JSON.parse(data)
  return JSON.parse(new TextDecoder().decode(data))
}

const SESSION_KEY = 'workverse_session'
const LAST_TEAM_KEY = 'workverse_last_team'

// Waits between tries to connect again. The last one repeats.
const RETRY_WAITS_MS = [1000, 2000, 4000, 8000, 15000]
// How long the server may take to answer when we look whether the connection still works.
const CHECK_TIMEOUT_MS = 5000
// Shorter breaks than this are not worth a message.
const NOTICEABLE_BREAK_MS = 2000
// Nakama's answers when an office cannot be joined.
const MATCH_NOT_FOUND = 4
const MATCH_JOIN_REJECTED = 5

// The server answered, and the answer is no. Anything else is worth another try.
const isRefusal = (e: unknown) => e instanceof Response && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429

export interface TeamMember {
  userId: string
  role: TeamRole
  name: string
  // A small JPEG, PNG or WebP as a data URL. Empty when there is no photo.
  photo: string
  jobTitle: string
  managerId: string
  managerName: string
}

// Someone who is in the team's shared office right now.
export interface OfficePerson {
  userId: string
  name: string
  jobTitle: string
  status: string
  statusNote: { text: string; until: number }
}

// Own position is sent at most this often. The newest position is still always sent (see updatePlayer).
const POSITION_INTERVAL_MS = 100

export default class Network {
  private nakamaClient: Client
  private session!: Session
  private socket!: DefaultSocket
  private closeSocket = () => {}
  // True from the first connection until it drops. While it is made again, `reconnecting` is set.
  private live = false
  private reconnecting?: Promise<void>
  // Ends the wait before the next try.
  private retryNow = () => {}
  private matchId?: string
  // Map of the room this client is in. Set on join, read when the game scene starts.
  roomMapId?: string
  // Team that owns the room, when it is a team room.
  roomTeamId?: string
  // This tab's presence in the current match. Match events name players by this ID, not by the user ID.
  private matchSessionId?: string
  private pendingPosition?: { x: number; y: number; anim: string }
  private lastPositionSentAt = 0
  private positionTimer?: ReturnType<typeof setTimeout>
  private listPollTimer?: ReturnType<typeof setInterval>
  private joinedPlayerIds = new Set<string>()
  private channelJoins = new Map<string, Promise<string>>()
  private chats = new Map<string, ConversationInfo & { target: string }>()
  // Everyone in the office except me, as the server last reported them. Kept so a game scene
  // that starts after the join (and so misses the join events) can still draw every player.
  private roster = new Map<string, IPlayer>()
  // The status I picked, and the things that change what others see for a while.
  private chosenStatus: ChosenStatus = DEFAULT_STATUS
  private statusEndTimer?: ReturnType<typeof setTimeout>
  private inMeetingRoom = false
  private idle = false
  // What the office needs to hear again after a lost connection.
  private joinDetails?: Record<string, string>
  private sharedOffice = false
  private returning = false
  private inside = false
  private onVideo = false
  private myName = ''
  private myTitle = ''
  private lastPosition?: { x: number; y: number; anim: string }

  webRTC?: WebRTC
  readonly calls = new Calls(this)
  readonly alerts = new Alerts(this)
  mySessionId!: string

  constructor() {
    this.nakamaClient = new Client(SERVER_KEY, SERVER_HOST, SERVER_PORT, USE_SSL)
    this.restoreSession().catch(() => store.dispatch(setAuthStatus('signedOut')))
    phaserEvents.on(Event.MY_PLAYER_NAME_CHANGE, this.updatePlayerName, this)
    phaserEvents.on(Event.MY_PLAYER_TEXTURE_CHANGE, this.updatePlayer, this)
    phaserEvents.on(Event.MY_PLAYER_JOB_TITLE_CHANGE, this.updateJobTitle, this)
    // A phone cuts the connection when it locks or shows another app, and the page may not hear of it.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.keepSession()
      else this.checkConnection()
    })
    window.addEventListener('online', () => this.checkConnection())
  }

  private async restoreSession() {
    const signedOut = () => {
      localStorage.removeItem(SESSION_KEY)
      store.dispatch(setAuthStatus('signedOut'))
    }
    try {
      const { token, refreshToken } = JSON.parse(localStorage.getItem(SESSION_KEY) ?? '') as { token: string; refreshToken: string }
      this.session = Session.restore(token, refreshToken)
    } catch {
      return signedOut()
    }
    const now = Date.now() / 1000
    if (this.session.isexpired(now)) {
      if (this.session.isrefreshexpired(now)) return signedOut()
      try {
        await this.keepTrying(() => this.renewSession())
      } catch {
        return signedOut()
      }
    }
    await this.keepTrying(() => this.openSocket())
    await this.enterWorkspace()
  }

  private async renewSession() {
    this.session = await this.nakamaClient.sessionRefresh(this.session)
    this.saveSession(this.session)
  }

  // Saves the newest sign-in, which is renewed all the time, unless this browser signed out or changed account.
  private keepSession() {
    try {
      const { token, refreshToken } = JSON.parse(localStorage.getItem(SESSION_KEY) ?? '')
      if (Session.restore(token, refreshToken).user_id === this.session.user_id) this.saveSession(this.session)
    } catch {
      // Not signed in.
    }
  }

  private saveSession(session: Session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: session.token, refreshToken: session.refresh_token }))
  }

  // Signs in with email and password. Creates the account when `create` is true.
  async signIn(email: string, password: string, create: boolean) {
    const session = await this.nakamaClient.authenticateEmail(email, password, create)
    this.session = session
    this.saveSession(session)
    await this.openSocket()
    await this.enterWorkspace()
  }

  async signOut() {
    await this.alerts.signOut()
    localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem(LAST_TEAM_KEY)
    window.location.reload()
  }

  private async openSocket() {
    const adapter = new WebSocketAdapterText()
    const socket = this.nakamaClient.createSocket(USE_SSL, false, adapter) as DefaultSocket
    this.closeSocket = () => {
      try {
        adapter.close()
      } catch {
        // Closed already.
      }
    }
    this.socket = socket

    socket.onmatchdata = (matchData) => {
      if (this.socket !== socket) return
      const data = matchData.data ? decode(matchData.data) : {}
      this.handleMatchData(matchData.op_code, data)
    }

    socket.onchannelmessage = (channelMessage) => {
      if (this.socket !== socket) return
      const myUserId = this.session.user_id!
      const myName = store.getState().user.savedProfile?.name ?? ''
      const channelId = channelMessage.channel_id
      const code = channelMessage.code ?? MESSAGE_NEW
      if (code === MESSAGE_CHANGED) store.dispatch(updateMessage({ channelId, item: toChatItem(channelMessage) }))
      else if (code === MESSAGE_REMOVED) store.dispatch(removeMessage({ channelId, id: channelMessage.message_id }))
      else if (code === MESSAGE_NEW) {
        store.dispatch(receiveMessage({ channelId, item: toChatItem(channelMessage), myUserId, myName, away: document.hidden }))
        notifyMessage(channelId, toChatItem(channelMessage), myUserId, myName)
      }
    }

    socket.onnotification = (notification) => {
      if (notification.code === DIRECT_MESSAGE_OPENED && notification.sender_id) this.answerDirectMessage(notification.sender_id)
      else this.calls.told(notification.code, notification.content)
    }

    const lost = () => {
      if (this.socket === socket) this.connectionLost()
    }
    socket.ondisconnect = lost
    socket.onheartbeattimeout = lost

    try {
      await socket.connect(this.session, false)
    } catch (e) {
      this.closeSocket()
      throw e
    }
    this.live = true
  }

  // ─── Lost connections ─────────────────────────────────────────────────────

  // Repeats something until the server can be reached. Fails only when the server says no.
  private async keepTrying(task: () => Promise<void>) {
    for (let tries = 0; ; tries++) {
      try {
        return await task()
      } catch (e) {
        if (isRefusal(e)) throw e
        console.warn('Could not reach the server. Trying again.', e)
      }
      await new Promise<void>((resolve) => {
        this.retryNow = resolve
        setTimeout(resolve, RETRY_WAITS_MS[Math.min(tries, RETRY_WAITS_MS.length - 1)])
      })
    }
  }

  // A connection that died while the phone slept can still look open, so ask the server for an answer.
  private async checkConnection() {
    this.retryNow()
    if (!this.live) return
    const socket = this.socket
    try {
      await socket.send({ ping: {} }, CHECK_TIMEOUT_MS)
    } catch {
      if (this.socket === socket) this.connectionLost()
    }
  }

  private connectionLost() {
    if (!this.live) return
    this.live = false
    this.closeSocket()
    if (this.reconnecting) return
    store.dispatch(setReconnecting(true))
    const lostAt = Date.now()
    this.reconnecting = this.keepTrying(async () => {
      await this.renewSession()
      await this.openSocket()
      try {
        await this.returnToOffice()
      } catch (e) {
        this.live = false
        this.closeSocket()
        throw e
      }
      // It dropped again in the meantime.
      if (!this.live) throw new Error('Lost the connection again')
    }).then(
      () => {
        this.reconnecting = undefined
        store.dispatch(setReconnecting(false))
        if (Date.now() - lostAt > NOTICEABLE_BREAK_MS) store.dispatch(addToast({ type: 'info', message: 'You are connected again' }))
        this.webRTC?.reconnect()
        if (this.matchId) this.tellOffice()
        this.rejoinChats()
      },
      // The sign-in ran out, or the office is not ours to enter any more. A fresh start sorts out which.
      () => window.location.reload()
    )
  }

  private async returnToOffice() {
    if (!this.matchId) return
    const was = this.matchSessionId
    const join = (matchId: string) => {
      this.returning = true
      return this.socket.joinMatch(matchId, undefined, { ...this.joinDetails, ...(was ? { was } : {}) })
    }
    try {
      await join(this.matchId)
    } catch (e) {
      const { code } = e as { code?: number }
      if (code !== MATCH_NOT_FOUND && code !== MATCH_JOIN_REJECTED) throw e
      // The room closed while we were away. The team's office opens again, but only for the team.
      await this.loadMyTeams()
      const { teams, currentTeam } = store.getState().account
      if (!this.sharedOffice || !teams.some((t) => t.team.id === currentTeam?.id)) throw new Response(null, { status: 404 })
      const matchId = await this.findOffice()
      const match = await join(matchId)
      this.matchId = matchId
      // The team changed its map, so the office has to be drawn again.
      if (labelField(match.label, 'mapId') !== this.roomMapId) window.location.reload()
    }
  }

  // Everything the office knows about me, as it may have forgotten.
  private tellOffice() {
    if (!this.inside) return
    this.send(OpCode.UPDATE_PLAYER_NAME, { name: this.myName })
    if (this.lastPosition) this.send(OpCode.UPDATE_PLAYER, this.lastPosition)
    if (this.myTitle) this.send(OpCode.UPDATE_JOB_TITLE, { jobTitle: this.myTitle })
    this.send(OpCode.READY_TO_CONNECT)
    if (this.onVideo) this.send(OpCode.VIDEO_CONNECTED)
    this.shareStatus()
    const { computer, whiteboard, meeting } = store.getState()
    if (computer.computerDialogOpen && computer.computerId) this.connectToComputer(computer.computerId)
    if (whiteboard.whiteboardDialogOpen && whiteboard.whiteboardId) this.connectToWhiteboard(whiteboard.whiteboardId)
    if (meeting.room) this.shareMeetingState()
    else this.send(OpCode.MEETING, { roomId: null })
  }

  // Joins every chat again and loads what was said in the meantime.
  private rejoinChats() {
    this.channelJoins.clear()
    for (const info of this.chats.values()) {
      if (!store.getState().messages.conversations[info.key]?.loaded) {
        this.openConversation(info, true)
        continue
      }
      this.joinChannel(info)
        .then((channelId) => this.loadHistory(info.key, channelId))
        .catch((e) => console.warn('Could not catch up on a chat', e))
    }
  }

  private async enterWorkspace() {
    this.mySessionId = this.session.user_id!
    store.dispatch(setSessionId(this.mySessionId))
    store.dispatch(setChatMemory(readChatMemory(this.mySessionId)))
    keepChatMemory(this.mySessionId)

    // Load saved profile and populate store for LoginDialog auto-fill
    await this.loadProfileFromServer()
    await this.ensureDisplayName()
    await this.loadMyTeams()

    const lastTeam = localStorage.getItem(LAST_TEAM_KEY)
    if (lastTeam && store.getState().account.teams.some((t) => t.team.id === lastTeam)) {
      await this.selectTeam(lastTeam)
    }

    // Signed in only once the team step is settled, so the picker never flashes in.
    store.dispatch(setAuthStatus('signedIn'))
    store.dispatch(setLobbyJoined(true))
    this.alerts.start()
  }

  // ─── Alerts, and calls to people who are elsewhere (server/nakama/src/alerts.ts) ───

  async saveAlertDevice(device: { endpoint: string; p256dh: string; auth: string }) {
    await this.nakamaClient.rpc(this.session, 'save_alert_device', device)
  }

  async removeAlertDevice(endpoint: string) {
    await this.nakamaClient.rpc(this.session, 'remove_alert_device', { endpoint })
  }

  // Rings someone, or rings them again. quiet: they have Do Not Disturb on. reached: something rang.
  async ringPerson(userId: string) {
    const teamId = this.roomTeamId ?? this.requireTeamId()
    const result = await this.nakamaClient.rpc(this.session, 'ring_person', { to: userId, teamId, roomId: this.matchId })
    return parsePayload<{ quiet: boolean; reached: boolean }>(result.payload, { quiet: false, reached: false })
  }

  stopRinging(userId: string, connected: boolean) {
    this.nakamaClient.rpc(this.session, 'stop_ring', { to: userId, connected }).catch((e) => console.warn('Could not stop ringing', e))
  }

  // Resolves to where the caller is. Nothing when they stopped waiting.
  async answerRing(from: string, accept: boolean) {
    const result = await this.nakamaClient.rpc(this.session, 'answer_ring', { from, accept })
    return parsePayload<{ teamId?: string; roomId?: string; name?: string }>(result.payload, {})
  }

  isIn(matchId: string) {
    return this.matchId === matchId
  }

  // Whether someone is in the office I am in.
  isHere(userId: string) {
    return [...this.roster.values()].some((p) => p.userId === userId)
  }

  // ─── Teams ────────────────────────────────────────────────────────────────

  async loadMyTeams() {
    const result = await this.nakamaClient.rpc(this.session, 'list_my_teams', {})
    store.dispatch(setMyTeams(parsePayload<MyTeam[]>(result.payload, [])))
  }

  // Makes a team the current one: its office, channels, and meetings load from here.
  async selectTeam(teamId: string) {
    const entry = store.getState().account.teams.find((t) => t.team.id === teamId)
    if (!entry) throw new Error('You are not a member of that team')
    store.dispatch(setCurrentTeam({ id: entry.team.id, name: entry.team.name, role: entry.role, mapId: templateById(entry.team.mapId).id }))
    localStorage.setItem(LAST_TEAM_KEY, teamId)
    this.loadTeamChats(teamId)
    if (this.listPollTimer) clearInterval(this.listPollTimer)
    await this.refreshRoomList()
    this.listPollTimer = setInterval(() => this.refreshRoomList(), 3000)
  }

  // Forgets the current team so the team picker shows again.
  clearCurrentTeam() {
    if (this.listPollTimer) clearInterval(this.listPollTimer)
    this.listPollTimer = undefined
    localStorage.removeItem(LAST_TEAM_KEY)
    store.dispatch(setCurrentTeam(null))
  }

  async createTeam(name: string, mapId?: string) {
    const result = await this.nakamaClient.rpc(this.session, 'create_team', { name, mapId })
    const { team, role } = parsePayload<{ team: TeamSummary; role: TeamRole }>(result.payload, {} as any)
    await this.loadMyTeams()
    return { team, role }
  }

  async joinTeam(code: string) {
    const result = await this.nakamaClient.rpc(this.session, 'join_team', { code })
    const { team } = parsePayload<{ team: TeamSummary; role: TeamRole }>(result.payload, {} as any)
    await this.loadMyTeams()
    return team
  }

  // The team's own layout for the team space, or null if it has not been saved yet.
  async getTeamLayout(teamId: string): Promise<TeamLayout | StudioLayout | null> {
    const result = await this.nakamaClient.rpc(this.session, 'get_team_layout', { teamId })
    const { layout } = parsePayload<{ layout: TeamLayout | StudioLayout | null }>(result.payload, { layout: null })
    return layout
  }

  async setTeamLayout(teamId: string, layout: StudioLayout) {
    await this.nakamaClient.rpc(this.session, 'set_team_layout', { teamId, layout })
  }

  async setTeamMap(teamId: string, mapId: string) {
    const result = await this.nakamaClient.rpc(this.session, 'set_team_map', { teamId, mapId })
    const { mapId: saved } = parsePayload<{ mapId: string }>(result.payload, { mapId })
    await this.loadMyTeams()
    const current = store.getState().account.currentTeam
    if (current?.id === teamId) store.dispatch(setCurrentTeam({ ...current, mapId: saved }))
  }

  async listTeamMembers(teamId: string): Promise<TeamMember[]> {
    const result = await this.nakamaClient.rpc(this.session, 'list_team_members', { teamId })
    return parsePayload<TeamMember[]>(result.payload, [])
  }

  // Who is in the team's shared office, without joining it. null when the server is too old to say.
  async listOfficePeople(teamId: string): Promise<OfficePerson[] | null> {
    try {
      const result = await this.nakamaClient.rpc(this.session, 'list_office_people', { teamId })
      return parsePayload<OfficePerson[]>(result.payload, [])
    } catch (e) {
      if (e instanceof Response && e.status === 404) return null
      throw e
    }
  }

  async setMemberRole(teamId: string, userId: string, role: 'admin' | 'member') {
    await this.nakamaClient.rpc(this.session, 'set_member_role', { teamId, userId, role })
  }

  // Owners and admins set a member's job title and manager. An empty manager removes it.
  async updateMemberDetails(teamId: string, userId: string, details: { jobTitle?: string; managerId?: string }) {
    await this.nakamaClient.rpc(this.session, 'update_member_details', { teamId, userId, ...details })
  }

  // Saves the profile photo, a small data URL. An empty string removes it.
  async savePhoto(photo: string) {
    await this.nakamaClient.rpc(this.session, 'save_profile', { photo })
  }

  // The job title an owner or admin set for me in the current team. Empty in the public lobby.
  async loadMyJobTitle(): Promise<string> {
    const teamId = store.getState().account.currentTeam?.id
    const myId = this.session.user_id
    if (!teamId || !myId) return ''
    try {
      const me = (await this.listTeamMembers(teamId)).find((m) => m.userId === myId)
      return me?.jobTitle ?? ''
    } catch {
      return ''
    }
  }

  async removeMember(teamId: string, userId: string) {
    await this.nakamaClient.rpc(this.session, 'remove_member', { teamId, userId })
  }

  async resetInviteCode(teamId: string): Promise<TeamSummary> {
    const result = await this.nakamaClient.rpc(this.session, 'reset_invite_code', { teamId })
    const team = parsePayload<TeamSummary>(result.payload, {} as TeamSummary)
    await this.loadMyTeams()
    return team
  }

  private async loadProfileFromServer() {
    try {
      const result = await this.nakamaClient.rpc(this.session, 'load_profile', {})
      const profile = parsePayload<Partial<SavedProfile>>(result.payload, {})
      if (profile.name) {
        store.dispatch(setSavedProfile({
          name: profile.name,
          jobTitle: profile.jobTitle ?? '',
          avatarKey: profile.avatarKey ?? '',
        }))
      }
    } catch {
      // no saved profile yet
    }
  }

  // Gives people who have never set a name one from their email, so teammates see a real name.
  // They can change it in the game.
  private async ensureDisplayName() {
    if (store.getState().user.savedProfile?.name) return
    try {
      const account = await this.nakamaClient.getAccount(this.session)
      const name = nameFromEmail(account.email ?? '')
      if (name) await this.saveProfile(name, '')
    } catch {
      // Without a name, teammates see a placeholder until the person sets one.
    }
  }

  async saveProfile(name: string, avatarKey: string) {
    try {
      await this.nakamaClient.rpc(this.session, 'save_profile', { name, avatarKey })
      store.dispatch(setSavedProfile({ name, jobTitle: '', avatarKey }))
    } catch (e) {
      console.warn('Failed to save profile', e)
    }
  }

  private requireTeamId(): string {
    const teamId = store.getState().account.currentTeam?.id
    if (!teamId) throw new Error('Choose a team first')
    return teamId
  }

  private async refreshRoomList() {
    const teamId = store.getState().account.currentTeam?.id
    if (!teamId) return
    try {
      const result = await this.nakamaClient.rpc(this.session, 'list_custom_matches', { teamId })
      const rooms: Array<{ roomId: string; clients: number; metadata: any }> = parsePayload(result.payload, [])
      store.dispatch(
        setAvailableRooms(
          rooms.map((r) => ({
            roomId: r.roomId, clients: r.clients, maxClients: 50, metadata: r.metadata,
          }))
        )
      )
    } catch {}
  }

  async joinOrCreatePublic() {
    await this.joinMatch(await this.findOffice())
  }

  private async findOffice(): Promise<string> {
    const result = await this.nakamaClient.rpc(this.session, 'find_or_create_public', { teamId: this.requireTeamId() })
    return parsePayload<{ matchId: string }>(result.payload, { matchId: '' }).matchId
  }

  async joinCustomById(roomId: string, password: string | null) {
    await this.joinMatch(roomId, password ? { password } : undefined)
  }

  async createCustom(roomData: IRoomData) {
    const { name, description, password } = roomData
    const result = await this.nakamaClient.rpc(this.session, 'create_custom_match', { name, description, password, teamId: this.requireTeamId() })
    const { matchId } = parsePayload<{ matchId: string }>(result.payload, { matchId: '' })
    await this.joinMatch(matchId)
  }

  private async joinMatch(matchId: string, metadata?: Record<string, string>) {
    // Another tab of this account holds the office, and its peer ID would clash with ours.
    if (!(await claimOffice(this.mySessionId))) throw new Error(OFFICE_OPEN_ELSEWHERE)
    if (this.listPollTimer) {
      clearInterval(this.listPollTimer)
      this.listPollTimer = undefined
    }
    await this.reconnecting
    this.matchId = matchId
    this.joinDetails = metadata
    // One peer per tab: a second peer with the same ID would be rejected.
    if (!this.webRTC) this.webRTC = new WebRTC(this.mySessionId, this)
    const match = await this.socket.joinMatch(matchId, undefined, metadata)
    this.roomMapId = labelField(match.label, 'mapId')
    this.roomTeamId = labelField(match.label, 'teamId')
    this.sharedOffice = labelField(match.label, 'public') === true
  }

  private handleMatchData(opCode: number, data: any) {
    switch (opCode) {
      case OpCode.SEND_ROOM_DATA:
        store.dispatch(setJoinedRoomData({ id: data.id, name: data.name, description: data.description }))
        break

      case OpCode.FULL_STATE: {
        const state: IOfficeState = data
        const myId: string = data.mySessionId
        // The server names this tab's presence here; match events use the same ID.
        this.matchSessionId = myId

        // After a lost connection most of the office is still on screen, so only what changed is touched.
        const returning = this.returning
        this.returning = false
        if (returning) {
          if (!data.back) this.webRTC?.dropCalls()
          for (const sid of [...this.roster.keys()]) if (!state.players[sid]) this.removePlayer(sid, true, state.players)
          phaserEvents.emit(Event.ITEM_USERS_CLEARED)
        }

        this.roster.clear()
        for (const [sid, player] of Object.entries(state.players) as [string, IPlayer][]) {
          if (sid !== myId) this.addPlayer(sid, player, returning)
        }

        for (const [wbId, wb] of Object.entries(state.whiteboards) as [string, IWhiteboard][]) {
          store.dispatch(setWhiteboardUrls({ whiteboardId: wbId, roomId: wb.roomId }))
          for (const userId of wb.connectedUser) phaserEvents.emit(Event.ITEM_USER_ADDED, userId, wbId, ItemType.WHITEBOARD)
        }

        for (const [compId, comp] of Object.entries(state.computers) as [string, any][]) {
          for (const userId of comp.connectedUser) phaserEvents.emit(Event.ITEM_USER_ADDED, userId, compId, ItemType.COMPUTER)
        }

        store.dispatch(loadChatMessages(state.chatMessages))
        this.setDesks(state.desks ?? null)
        this.setMeetings(state.meetings ?? null, state.now)
        break
      }

      case OpCode.PLAYER_ADDED: {
        // back: someone whose connection dropped for a moment.
        const { sessionId, player, back } = data as { sessionId: string; player: IPlayer; back?: boolean }
        if (sessionId !== this.matchSessionId) this.addPlayer(sessionId, player, !!back)
        break
      }

      case OpCode.PLAYER_REMOVED: {
        const { sessionId, back } = data as { sessionId: string; back?: boolean }
        if (this.roster.has(sessionId)) this.removePlayer(sessionId, !!back)
        break
      }

      case OpCode.SNAPSHOT: {
        const { players } = data as { players: { sessionId: string; x: number; y: number; anim: string }[] }
        for (const p of players) {
          if (p.sessionId === this.matchSessionId) continue
          const known = this.roster.get(p.sessionId)
          if (known) this.roster.set(p.sessionId, { ...known, x: p.x, y: p.y, anim: p.anim } as IPlayer)
          phaserEvents.emit(Event.PLAYER_UPDATED, 'x', p.x, p.sessionId)
          phaserEvents.emit(Event.PLAYER_UPDATED, 'y', p.y, p.sessionId)
          phaserEvents.emit(Event.PLAYER_UPDATED, 'anim', p.anim, p.sessionId)
        }
        break
      }

      case OpCode.PLAYER_UPDATED: {
        const { sessionId, field, value } = data as { sessionId: string; field: string; value: any }
        if (sessionId === this.matchSessionId) break
        const known = this.roster.get(sessionId)
        if (known) this.roster.set(sessionId, { ...known, [field]: value } as IPlayer)
        phaserEvents.emit(Event.PLAYER_UPDATED, field, value, sessionId)

        if (field === 'name' && value !== '' && !this.joinedPlayerIds.has(sessionId)) {
          this.joinedPlayerIds.add(sessionId)
          store.dispatch(setPlayerNameMap({ id: sessionId, name: value as string }))
          store.dispatch(pushPlayerJoinedMessage(value as string))
          store.dispatch(addToast({ type: 'join', message: `${value} joined the office` }))
        }
        if (field === 'status') store.dispatch(setPlayerStatus({ id: sessionId, status: value as string }))
        if (field === 'statusNote') store.dispatch(setPlayerStatusNote({ id: sessionId, note: value }))
        if (field === 'jobTitle') store.dispatch(setPlayerJobTitle({ id: sessionId, jobTitle: value as string }))
        break
      }

      case OpCode.COMPUTER_USER_ADDED:
        phaserEvents.emit(Event.ITEM_USER_ADDED, data.sessionId, data.computerId, ItemType.COMPUTER)
        break
      case OpCode.COMPUTER_USER_REMOVED:
        phaserEvents.emit(Event.ITEM_USER_REMOVED, data.sessionId, data.computerId, ItemType.COMPUTER)
        break
      case OpCode.WHITEBOARD_USER_ADDED:
        phaserEvents.emit(Event.ITEM_USER_ADDED, data.sessionId, data.whiteboardId, ItemType.WHITEBOARD)
        break
      case OpCode.WHITEBOARD_USER_REMOVED:
        phaserEvents.emit(Event.ITEM_USER_REMOVED, data.sessionId, data.whiteboardId, ItemType.WHITEBOARD)
        break
      case OpCode.CHAT_MESSAGE_ADDED:
        store.dispatch(pushChatMessage(data))
        break
      case OpCode.ADD_CHAT_MESSAGE:
        phaserEvents.emit(Event.UPDATE_DIALOG_BUBBLE, data.clientId, data.content)
        break
      case OpCode.DISCONNECT_STREAM: {
        const streamUserId = store.getState().user.playerUserIdMap[data.clientId]
        if (!streamUserId) break
        this.webRTC?.dropRinging(streamUserId)
        this.webRTC?.hangUpFrom(streamUserId)
        break
      }
      case OpCode.DESKS: {
        const before = store.getState().desk.myDesk
        this.setDesks(data.desks)
        const mine = store.getState().desk.myDesk
        if (mine !== before) store.dispatch(addToast({ type: 'info', message: mine ? 'This is your desk now' : 'You gave up your desk' }))
        break
      }
      case OpCode.MEETINGS:
        this.setMeetings(data.meetings, data.now)
        break
      case OpCode.WAVE: {
        const { from, to, blocked } = data as { from: string; to: string; blocked: boolean }
        if (from !== this.matchSessionId) {
          phaserEvents.emit(Event.WAVE_RECEIVED, from)
          break
        }
        const name = store.getState().user.playerNameMap.get(sanitizeId(to)) || 'them'
        store.dispatch(addToast({ type: 'info', message: blocked ? `${name} has Do Not Disturb on` : `You waved to ${name}` }))
        break
      }
      case OpCode.STOP_SCREEN_SHARE: {
        const computerState = store.getState().computer
        computerState.shareScreenManager?.onUserLeft(data.clientId)
        break
      }
    }
  }

  private addPlayer(sid: string, player: IPlayer, quiet: boolean) {
    this.roster.set(sid, player)
    phaserEvents.emit(Event.PLAYER_JOINED, player, sid)
    if (player.name) {
      store.dispatch(setPlayerNameMap({ id: sid, name: player.name }))
      if (!quiet) {
        store.dispatch(pushPlayerJoinedMessage(player.name))
        store.dispatch(addToast({ type: 'join', message: `${player.name} is here` }))
      }
      this.joinedPlayerIds.add(sid)
    }
    for (const field of ['name', 'x', 'y', 'anim', 'status', 'statusNote', 'jobTitle', 'readyToConnect', 'videoConnected'] as const) {
      if (player[field] !== undefined && player[field] !== '') phaserEvents.emit(Event.PLAYER_UPDATED, field, player[field], sid)
    }
    if (player.status) store.dispatch(setPlayerStatus({ id: sid, status: player.status }))
    if (player.statusNote) store.dispatch(setPlayerStatusNote({ id: sid, note: player.statusNote }))
    if (player.jobTitle) store.dispatch(setPlayerJobTitle({ id: sid, jobTitle: player.jobTitle }))
    if (player.userId) store.dispatch(setPlayerUserId({ id: sid, userId: player.userId }))
  }

  // quiet: they are coming straight back, or left while I was away.
  private removePlayer(sid: string, quiet: boolean, stillHere?: Record<string, IPlayer>) {
    const { playerNameMap, playerUserIdMap } = store.getState().user
    const name = playerNameMap.get(sanitizeId(sid)) ?? ''
    const userId = playerUserIdMap[sid]
    this.joinedPlayerIds.delete(sid)
    this.roster.delete(sid)
    phaserEvents.emit(Event.PLAYER_LEFT, sid)
    store.dispatch(removePlayerNameMap(sid))
    store.dispatch(removePlayerData(sid))
    // Calls belong to the person, not to their connection.
    const back = stillHere ? Object.values(stillHere).some((p) => p.userId === userId) : quiet
    if (userId && !back) {
      this.webRTC?.dropRinging(userId)
      this.webRTC?.deleteVideoStream(userId)
      this.webRTC?.deleteOnCalledVideoStream(userId)
    }
    if (quiet) return
    store.dispatch(pushPlayerLeftMessage(name))
    if (name) store.dispatch(addToast({ type: 'leave', message: `${name} left the office` }))
  }

  private setDesks(owners: DeskOwners | null) {
    store.dispatch(setDeskOwners({ owners, myUserId: this.mySessionId }))
  }

  private setMeetings(meetings: Record<string, Meeting> | null, now = Date.now()) {
    const myId = this.matchSessionId ?? ''
    store.dispatch(setMeetings({ meetings, now, myId }))
    const { meeting, user } = store.getState()
    const members = meeting.room && meetings?.[meeting.room.id]?.members
    // Not in it yet when the answer to our own message is still on its way.
    if (!members?.[myId]) return
    const others = Object.keys(members).filter((id) => id !== myId)
    this.webRTC?.setMeeting(others.map((id) => user.playerUserIdMap[id]).filter(Boolean))
  }

  // Starts the meeting of a meeting room, or joins the one going on there.
  enterMeeting(room: { id: string; label: string }) {
    // People outside the meeting should not hear it.
    this.webRTC?.hangUpAll()
    this.webRTC?.setMeeting([])
    store.dispatch(setMeetingRoom(room))
    this.shareMeetingState()
  }

  leaveMeeting() {
    if (!store.getState().meeting.room) return
    this.webRTC?.stopScreen()
    this.webRTC?.setMeeting(null)
    store.dispatch(setMeetingRoom(null))
    this.send(OpCode.MEETING, { roomId: null })
  }

  // Tells the people in my meeting what I have on.
  shareMeetingState() {
    const { meeting, user } = store.getState()
    if (!meeting.room) return
    this.send(OpCode.MEETING, {
      roomId: meeting.room.id, mic: user.micOn, camera: user.cameraOn, screen: meeting.sharing, board: meeting.boardOpen,
    })
  }

  // Null gives up the desk I have.
  claimDesk(deskId: string | null) {
    this.send(OpCode.CLAIM_DESK, { deskId })
  }

  private send(opCode: number, data: unknown = {}) {
    // While the connection is away nothing is sent. tellOffice makes up for it.
    if (!this.matchId || this.reconnecting) return
    this.socket.sendMatchState(this.matchId, opCode, JSON.stringify(data))?.catch(() => {})
  }

  rosterEntries(): [string, IPlayer][] {
    return [...this.roster.entries()]
  }

  getRosterPlayer(sessionId: string): IPlayer | undefined {
    return this.roster.get(sessionId)
  }

  // Positions go out at most every POSITION_INTERVAL_MS. The newest one is always sent, even
  // when it arrives inside the interval, so the final stop position is never lost.
  updatePlayer(currentX: number, currentY: number, currentAnim: string) {
    this.pendingPosition = this.lastPosition = { x: currentX, y: currentY, anim: currentAnim }
    const wait = this.lastPositionSentAt + POSITION_INTERVAL_MS - Date.now()
    if (wait <= 0) {
      this.flushPosition()
    } else if (!this.positionTimer) {
      this.positionTimer = setTimeout(() => {
        this.positionTimer = undefined
        this.flushPosition()
      }, wait)
    }
  }

  private flushPosition() {
    const p = this.pendingPosition
    if (!p) return
    this.pendingPosition = undefined
    this.lastPositionSentAt = Date.now()
    this.send(OpCode.UPDATE_PLAYER, { x: p.x, y: p.y, anim: p.anim })
  }

  updatePlayerName(currentName: string) {
    this.myName = currentName
    this.send(OpCode.UPDATE_PLAYER_NAME, { name: currentName })
  }

  // My own pick, from the status menu. It shows at once, even in a meeting room; walking in or
  // out of a room, or going idle, takes over again from there.
  chooseStatus(chosen: ChosenStatus) {
    this.chosenStatus = chosen
    this.inMeetingRoom = false
    this.idle = false
    clearTimeout(this.statusEndTimer)
    const { until } = chosen.note
    if (until) {
      this.statusEndTimer = setTimeout(() => {
        this.chosenStatus = DEFAULT_STATUS
        this.shareStatus()
      }, Math.max(0, until - Date.now()))
    }
    this.shareStatus()
  }

  setIdle(idle: boolean) {
    this.idle = idle
    this.shareStatus()
  }

  private shareStatus() {
    const shown = shownStatus(this.chosenStatus, this.inMeetingRoom, this.idle)
    this.send(OpCode.UPDATE_STATUS, { status: shown.status, statusNote: shown.note })
    store.dispatch(setMyStatus(shown))
    phaserEvents.emit(Event.MY_PLAYER_STATUS_CHANGE, shown)
  }

  wave(sessionId: string) {
    this.send(OpCode.WAVE, { to: sessionId })
  }

  updateJobTitle(jobTitle: string) {
    this.myTitle = jobTitle
    this.send(OpCode.UPDATE_JOB_TITLE, { jobTitle })
    store.dispatch(setMyJobTitle(jobTitle))
  }

  readyToConnect() {
    this.inside = true
    this.send(OpCode.READY_TO_CONNECT)
    // The server starts everyone as Available, so a status kept from an earlier room is sent again.
    this.shareStatus()
    phaserEvents.emit(Event.MY_PLAYER_READY)
  }

  videoConnected() {
    this.onVideo = true
    this.send(OpCode.VIDEO_CONNECTED)
    phaserEvents.emit(Event.MY_PLAYER_VIDEO_CONNECTED)
  }

  // Cut call: the server relays this to everyone, and each of them ends their calls with us.
  hangUpCall() {
    this.send(OpCode.DISCONNECT_STREAM)
  }

  // Tells one person that the call between us is over. A call nobody answered yet has no line of its own
  // to say so.
  endCallWith(peerId: string) {
    const { playerUserIdMap } = store.getState().user
    for (const sessionId of Object.keys(playerUserIdMap)) {
      if (playerUserIdMap[sessionId].replace(/[^0-9a-z]/gi, 'G') === peerId) this.send(OpCode.END_CALL, { to: sessionId })
    }
  }

  enterZone(zone: MeetingZone) {
    store.dispatch(setCurrentZone({ id: zone.id, label: zone.label }))
    this.inMeetingRoom = true
    this.shareStatus()
  }

  leaveZone() {
    store.dispatch(setCurrentZone(null))
    this.inMeetingRoom = false
    this.shareStatus()
  }

  async joinById(matchId: string) {
    await this.joinMatch(matchId)
  }

  // Scheduled meetings. The server returns only meetings that have not ended or been cancelled.
  async listMeetings(): Promise<MeetingItem[]> {
    const result = await this.nakamaClient.rpc(this.session, 'list_meetings', { teamId: this.requireTeamId() })
    return parsePayload<MeetingItem[]>(result.payload, [])
  }

  async createMeeting(input: { title: string; description: string; startsAt: number; durationMin: number }): Promise<MeetingItem> {
    const result = await this.nakamaClient.rpc(this.session, 'create_meeting', { ...input, teamId: this.requireTeamId() })
    return parsePayload<MeetingItem>(result.payload, {} as MeetingItem)
  }

  async cancelMeeting(id: string): Promise<void> {
    await this.nakamaClient.rpc(this.session, 'cancel_meeting', { id })
  }

  // Joins the meeting's room, creating it on first join.
  async joinMeeting(id: string): Promise<void> {
    const result = await this.nakamaClient.rpc(this.session, 'join_meeting', { id })
    const { roomId } = parsePayload<{ roomId: string }>(result.payload, { roomId: '' })
    if (!roomId) throw new Error('Could not open the meeting room')
    await this.joinById(roomId)
  }

  // Joins a channel once. Joined channels deliver new messages in realtime, even when not open.
  private joinChannel(info: ConversationInfo & { target: string }): Promise<string> {
    const existing = this.channelJoins.get(info.key)
    if (existing) return existing
    store.dispatch(ensureConversation(info))
    this.chats.set(info.key, info)
    const join = this.socket
      .joinChat(info.target, info.kind === 'dm' ? 2 : 1, true, false)
      .then((channel) => {
        store.dispatch(setChannelId({ key: info.key, channelId: channel.id }))
        return channel.id
      })
    join.catch(() => this.channelJoins.delete(info.key))
    this.channelJoins.set(info.key, join)
    return join
  }

  // Loads the team's channels and every direct message that has something in it, so the chat list
  // and the unread counts are right before you open Chat.
  private async loadTeamChats(teamId: string) {
    this.refreshChannels(teamId)
    const myUserId = this.session.user_id!
    const members = await this.listTeamMembers(teamId).catch(() => [])
    const people = new Map(readContacts().map((c) => [c.userId, c.name]))
    for (const m of members) people.set(m.userId, m.name)
    people.delete(myUserId)
    const waiting = [...people].slice(-MAX_DIRECT_CHATS)
    const next = async (): Promise<void> => {
      const person = waiting.shift()
      if (!person) return
      const [userId, name] = person
      try {
        const list = await this.nakamaClient.listChannelMessages(this.session, directChannelId(myUserId, userId), 1, false)
        if (list.messages?.length) await this.openConversation(directMessageInfo({ userId, name }), true)
      } catch (e) {
        console.warn('Could not check a direct message', e)
      }
      return next()
    }
    await Promise.all([next(), next(), next(), next()])
  }

  // The team's channels: the starter ones, those on the server, and any this browser made before
  // channels were shared.
  async refreshChannels(teamId: string) {
    let shared: ChannelEntry[] = []
    try {
      const result = await this.nakamaClient.rpc(this.session, 'list_channels', { teamId })
      shared = parsePayload<ChannelEntry[]>(result.payload, [])
    } catch (e) {
      // 404: a server without shared channels.
      if (!(e instanceof Response && e.status === 404)) console.warn('Could not load channels', e)
    }
    this.rememberChannels(teamId, [...shared, ...readChannelList(teamId)])
  }

  private rememberChannels(teamId: string, list: ChannelEntry[]) {
    const bySlug = new Map<string, ChannelEntry>()
    for (const c of [...STARTER_CHANNELS, ...list]) if (!bySlug.has(c.slug)) bySlug.set(c.slug, c)
    const channels = [...bySlug.values()]
    localStorage.setItem(channelsStorageKey(teamId), JSON.stringify(channels.slice(STARTER_CHANNELS.length)))
    store.dispatch(setTeamChannels({ teamId, channels }))
    for (const c of channels) this.openConversation(this.channelInfo(teamId, c), true)
  }

  channelInfo(teamId: string, c: ChannelEntry) {
    return { key: roomKey(teamId, c.slug), kind: 'room' as const, title: c.title, target: roomTarget(teamId, c.slug) }
  }

  async createChannel(teamId: string, title: string): Promise<ChannelEntry> {
    const result = await this.nakamaClient.rpc(this.session, 'create_channel', { teamId, title })
    const entry = parsePayload<ChannelEntry | null>(result.payload, null)
    if (!entry) throw new Error('No channel came back')
    this.rememberChannels(teamId, [...readChannelList(teamId), entry])
    return entry
  }

  // Opens a conversation by its key, as alerts name it. Resolves to false when it is not in this team.
  async showConversation(key: string): Promise<boolean> {
    const { messages, account } = store.getState()
    const teamId = account.currentTeam?.id ?? ''
    if (!messages.conversations[key]) {
      const [kind, id, slug] = key.split(':')
      if (kind === 'dm') {
        const member = (await this.listTeamMembers(teamId)).find((m) => m.userId === id)
        if (!member) return false
        this.openConversation(directMessageInfo({ userId: id, name: member.name }))
      } else {
        if (id !== teamId || !slug) return false
        const known = [...STARTER_CHANNELS, ...readChannelList(teamId)].find((c) => c.slug === slug)
        this.openConversation(this.channelInfo(teamId, known ?? { slug, title: slug }))
      }
    }
    store.dispatch(setActiveConversation(key))
    return true
  }

  // Somebody on the team wrote to you for the first time.
  private async answerDirectMessage(userId: string) {
    const teamId = store.getState().account.currentTeam?.id
    if (!teamId || store.getState().messages.conversations[`dm:${userId}`]) return
    const member = (await this.listTeamMembers(teamId).catch(() => [])).find((m) => m.userId === userId)
    if (member) await this.openConversation(directMessageInfo({ userId, name: member.name }), true)
  }

  // Joins a channel (room) or direct message and loads its recent history.
  async openConversation(info: ConversationInfo & { target: string }, quiet = false) {
    if (store.getState().messages.conversations[info.key]?.loaded) return
    try {
      const channelId = await this.joinChannel(info)
      await this.loadHistory(info.key, channelId)
    } catch (e) {
      console.warn('Failed to open conversation', e)
      if (!quiet) store.dispatch(addToast({ type: 'info', message: `Could not open ${info.title}. Try again.` }))
    }
  }

  private async loadHistory(key: string, channelId: string, cursor?: string) {
    const list = await this.nakamaClient.listChannelMessages(this.session, channelId, HISTORY_PAGE, false, cursor)
    store.dispatch(setHistory({
      key,
      messages: (list.messages ?? []).map(toChatItem),
      older: list.next_cursor ?? '',
      more: !!cursor,
      myUserId: this.session.user_id!,
      myName: store.getState().user.savedProfile?.name ?? '',
    }))
  }

  async loadOlderMessages(key: string) {
    const conv = store.getState().messages.conversations[key]
    if (!conv?.channelId || !conv.older) return
    try {
      await this.loadHistory(key, conv.channelId, conv.older)
    } catch (e) {
      console.warn('Failed to load older messages', e)
      store.dispatch(addToast({ type: 'info', message: 'Could not load older messages. Try again.' }))
    }
  }

  // Resolves to false when it could not be sent, so the text can be kept.
  async sendChatMessage(key: string, text: string, replyTo?: Quote): Promise<boolean> {
    const conv = store.getState().messages.conversations[key]
    const trimmed = text.trim()
    if (!conv?.channelId || !trimmed) return false
    const myName = store.getState().user.savedProfile?.name ?? ''
    try {
      const ack = await this.socket.writeChatMessage(conv.channelId, { text: trimmed, name: myName, ...(replyTo ? { replyTo } : {}) })
      const myUserId = this.session.user_id!
      store.dispatch(receiveMessage({
        channelId: conv.channelId,
        item: {
          id: ack.message_id,
          senderId: myUserId,
          name: myName || 'Someone',
          text: trimmed,
          createdAt: Date.parse(ack.create_time) || Date.now(),
          replyTo,
        },
        myUserId,
        myName,
      }))
      if (conv.kind === 'dm') rememberContact({ userId: key.slice('dm:'.length), name: conv.title })
      if (conv.kind === 'dm' || trimmed.includes('@')) this.alertOthers(ack.message_id)
      return true
    } catch (e) {
      console.warn('Failed to send message', e)
      store.dispatch(addToast({ type: 'info', message: 'Message not sent. Check your connection.' }))
      return false
    }
  }

  // Lets the people a message is for know, where Workverse is closed. The server decides who that is.
  private alertOthers(messageId: string) {
    const teamId = store.getState().account.currentTeam?.id
    if (!teamId) return
    this.nakamaClient.rpc(this.session, 'alert_message', { messageId, teamId }).catch((e) => console.warn('Could not send an alert', e))
  }

  // People can edit and delete only their own messages. The server checks it.
  async editChatMessage(key: string, id: string, text: string): Promise<boolean> {
    const conv = store.getState().messages.conversations[key]
    const m = conv?.messages.find((x) => x.id === id)
    const trimmed = text.trim()
    if (!conv?.channelId || !m || !trimmed) return false
    try {
      await this.socket.updateChatMessage(conv.channelId, id, {
        text: trimmed, name: m.name, edited: true,
        ...(m.replyTo ? { replyTo: m.replyTo } : {}),
        ...(m.reactions ? { reactions: m.reactions } : {}),
      })
      store.dispatch(updateMessage({ channelId: conv.channelId, item: { ...m, text: trimmed, edited: true } }))
      return true
    } catch (e) {
      console.warn('Failed to edit message', e)
      store.dispatch(addToast({ type: 'info', message: 'Change not saved. Check your connection.' }))
      return false
    }
  }

  async deleteChatMessage(key: string, id: string) {
    const channelId = store.getState().messages.conversations[key]?.channelId
    if (!channelId) return
    try {
      await this.socket.removeChatMessage(channelId, id)
      store.dispatch(removeMessage({ channelId, id }))
    } catch (e) {
      console.warn('Failed to delete message', e)
      store.dispatch(addToast({ type: 'info', message: 'Message not deleted. Check your connection.' }))
    }
  }

  async reactToMessage(key: string, id: string, emoji: string) {
    const toggle = () => store.dispatch(toggleReaction({ key, id, emoji, userId: this.session.user_id! }))
    toggle()
    try {
      await this.nakamaClient.rpc(this.session, 'react_to_message', { messageId: id, emoji })
    } catch (e) {
      toggle()
      console.warn('Failed to react', e)
      store.dispatch(addToast({ type: 'info', message: 'Reaction not saved. Try again.' }))
    }
  }

  connectToComputer(id: string) { this.send(OpCode.CONNECT_TO_COMPUTER, { computerId: id }) }
  disconnectFromComputer(id: string) { this.send(OpCode.DISCONNECT_FROM_COMPUTER, { computerId: id }) }
  connectToWhiteboard(id: string) { this.send(OpCode.CONNECT_TO_WHITEBOARD, { whiteboardId: id }) }
  disconnectFromWhiteboard(id: string) { this.send(OpCode.DISCONNECT_FROM_WHITEBOARD, { whiteboardId: id }) }
  onStopScreenShare(id: string) { this.send(OpCode.STOP_SCREEN_SHARE, { computerId: id }) }
  addChatMessage(content: string) { this.send(OpCode.ADD_CHAT_MESSAGE, { content }) }

  onChatMessageAdded(callback: (playerId: string, content: string) => void, context?: any) {
    phaserEvents.on(Event.UPDATE_DIALOG_BUBBLE, callback, context)
  }
  onItemUserAdded(callback: (playerId: string, key: string, itemType: ItemType) => void, context?: any) {
    phaserEvents.on(Event.ITEM_USER_ADDED, callback, context)
  }
  onItemUserRemoved(callback: (playerId: string, key: string, itemType: ItemType) => void, context?: any) {
    phaserEvents.on(Event.ITEM_USER_REMOVED, callback, context)
  }
  onPlayerJoined(callback: (player: IPlayer, key: string) => void, context?: any) {
    phaserEvents.on(Event.PLAYER_JOINED, callback, context)
  }
  onPlayerLeft(callback: (key: string) => void, context?: any) {
    phaserEvents.on(Event.PLAYER_LEFT, callback, context)
  }
  onMyPlayerReady(callback: (key: string) => void, context?: any) {
    phaserEvents.on(Event.MY_PLAYER_READY, callback, context)
  }
  onMyPlayerVideoConnected(callback: (key: string) => void, context?: any) {
    phaserEvents.on(Event.MY_PLAYER_VIDEO_CONNECTED, callback, context)
  }
  onPlayerUpdated(callback: (field: string, value: number | string, key: string) => void, context?: any) {
    phaserEvents.on(Event.PLAYER_UPDATED, callback, context)
  }
}
