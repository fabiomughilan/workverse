import { Client, Session, Socket } from '@heroiclabs/nakama-js'

function parsePayload<T>(payload: unknown, fallback: T): T {
  if (payload === null || payload === undefined) return fallback
  if (typeof payload === 'object') return payload as T
  try { return JSON.parse(payload as string) } catch { return fallback }
}
import { IComputer, IOfficeState, IPlayer, IWhiteboard } from '../../../types/IOfficeState'
import { IRoomData } from '../../../types/Rooms'
import { ItemType } from '../../../types/Items'
import { PlayerStatus } from '../../../types/PlayerStatus'
import WebRTC from '../web/WebRTC'
import { phaserEvents, Event } from '../events/EventCenter'
import type { MeetingZone } from '../scenes/MeetingZones'
import store from '../stores'
import { setSessionId, setPlayerNameMap, removePlayerNameMap, setMyStatus, setMyJobTitle, setSavedProfile, setCurrentZone, setPlayerStatus, setPlayerJobTitle, setPlayerUserId, removePlayerData, SavedProfile } from '../stores/UserStore'
import { setLobbyJoined, setJoinedRoomData, setAvailableRooms } from '../stores/RoomStore'
import { pushChatMessage, pushPlayerJoinedMessage, pushPlayerLeftMessage } from '../stores/ChatStore'
import { addToast } from '../stores/ToastStore'
import { setWhiteboardUrls } from '../stores/WhiteboardStore'
import { ChatItem, ConversationInfo, ensureConversation, receiveMessage, setChannelId, setHistory, STARTER_CHANNELS, readChannelList, roomKey, roomTarget } from '../stores/MessagesStore'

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
  }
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
  FULL_STATE: 50,
  PLAYER_ADDED: 51,
  PLAYER_REMOVED: 52,
  PLAYER_UPDATED: 53,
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

function decode(data: string | Uint8Array): any {
  if (typeof data === 'string') return JSON.parse(data)
  return JSON.parse(new TextDecoder().decode(data))
}

export default class Network {
  private nakamaClient: Client
  private session!: Session
  private socket!: Socket
  private matchId?: string
  private listPollTimer?: ReturnType<typeof setInterval>
  private joinedPlayerIds = new Set<string>()
  private channelJoins = new Map<string, Promise<string>>()

  webRTC?: WebRTC
  mySessionId!: string

  constructor() {
    this.nakamaClient = new Client(SERVER_KEY, SERVER_HOST, SERVER_PORT, USE_SSL)
    this.connect()
    phaserEvents.on(Event.MY_PLAYER_NAME_CHANGE, this.updatePlayerName, this)
    phaserEvents.on(Event.MY_PLAYER_TEXTURE_CHANGE, this.updatePlayer, this)
    phaserEvents.on(Event.PLAYER_DISCONNECTED, this.playerStreamDisconnect, this)
    phaserEvents.on(Event.MY_PLAYER_STATUS_CHANGE, this.updateStatus, this)
    phaserEvents.on(Event.MY_PLAYER_JOB_TITLE_CHANGE, this.updateJobTitle, this)
  }

  private async connect() {
    this.session = await this.nakamaClient.authenticateDevice(getDeviceId(), true)
    this.socket = this.nakamaClient.createSocket(USE_SSL)

    this.socket.onmatchdata = (matchData) => {
      const data = matchData.data ? decode(matchData.data) : {}
      this.handleMatchData(matchData.op_code, data)
    }

    this.socket.onchannelmessage = (channelMessage) => {
      const myUserId = this.session.user_id!
      const myName = store.getState().user.savedProfile?.name ?? ''
      store.dispatch(receiveMessage({
        channelId: channelMessage.channel_id,
        item: toChatItem(channelMessage),
        myUserId,
        myName,
      }))
    }

    await this.socket.connect(this.session, false)
    this.mySessionId = this.session.user_id!
    store.dispatch(setSessionId(this.mySessionId))
    this.joinStarterChannels()

    // Load saved profile and populate store for LoginDialog auto-fill
    await this.loadProfileFromServer()

    await this.refreshRoomList()
    this.listPollTimer = setInterval(() => this.refreshRoomList(), 3000)

    store.dispatch(setLobbyJoined(true))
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

  async saveProfile(name: string, jobTitle: string, avatarKey: string) {
    try {
      await this.nakamaClient.rpc(this.session, 'save_profile', { name, jobTitle, avatarKey })
      store.dispatch(setSavedProfile({ name, jobTitle, avatarKey }))
    } catch (e) {
      console.warn('Failed to save profile', e)
    }
  }

  private async refreshRoomList() {
    try {
      const result = await this.nakamaClient.rpc(this.session, 'list_custom_matches', {})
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
    const result = await this.nakamaClient.rpc(this.session, 'find_or_create_public', {})
    const { matchId } = parsePayload<{ matchId: string }>(result.payload, { matchId: '' })
    await this.joinMatch(matchId)
  }

  async joinCustomById(roomId: string, password: string | null) {
    await this.joinMatch(roomId, password ? { password } : undefined)
  }

  async createCustom(roomData: IRoomData) {
    const { name, description, password } = roomData
    const result = await this.nakamaClient.rpc(this.session, 'create_custom_match', { name, description, password })
    const { matchId } = parsePayload<{ matchId: string }>(result.payload, { matchId: '' })
    await this.joinMatch(matchId)
  }

  private async joinMatch(matchId: string, metadata?: Record<string, string>) {
    if (this.listPollTimer) {
      clearInterval(this.listPollTimer)
      this.listPollTimer = undefined
    }
    this.matchId = matchId
    this.webRTC = new WebRTC(this.mySessionId, this)
    await this.socket.joinMatch(matchId, undefined, metadata)
  }

  private handleMatchData(opCode: number, data: any) {
    switch (opCode) {
      case OpCode.SEND_ROOM_DATA:
        store.dispatch(setJoinedRoomData({ id: data.id, name: data.name, description: data.description }))
        break

      case OpCode.FULL_STATE: {
        const state: IOfficeState = data
        const myId: string = data.mySessionId

        for (const [sid, player] of Object.entries(state.players) as [string, IPlayer][]) {
          if (sid === myId) continue
          if (player.name) {
            phaserEvents.emit(Event.PLAYER_JOINED, player, sid)
            store.dispatch(setPlayerNameMap({ id: sid, name: player.name }))
            store.dispatch(pushPlayerJoinedMessage(player.name))
            this.joinedPlayerIds.add(sid)
            store.dispatch(addToast({ type: 'join', message: `${player.name} is here` }))
          }
          phaserEvents.emit(Event.PLAYER_UPDATED, 'x', player.x, sid)
          phaserEvents.emit(Event.PLAYER_UPDATED, 'y', player.y, sid)
          phaserEvents.emit(Event.PLAYER_UPDATED, 'anim', player.anim, sid)
          if (player.status) {
            phaserEvents.emit(Event.PLAYER_UPDATED, 'status', player.status, sid)
            store.dispatch(setPlayerStatus({ id: sid, status: player.status }))
          }
          if (player.jobTitle) {
            phaserEvents.emit(Event.PLAYER_UPDATED, 'jobTitle', player.jobTitle, sid)
            store.dispatch(setPlayerJobTitle({ id: sid, jobTitle: player.jobTitle }))
          }
          if (player.userId) store.dispatch(setPlayerUserId({ id: sid, userId: player.userId }))
        }

        for (const [wbId, wb] of Object.entries(state.whiteboards) as [string, IWhiteboard][]) {
          store.dispatch(setWhiteboardUrls({ whiteboardId: wbId, roomId: wb.roomId }))
          for (const userId of wb.connectedUser) phaserEvents.emit(Event.ITEM_USER_ADDED, userId, wbId, ItemType.WHITEBOARD)
        }

        for (const [compId, comp] of Object.entries(state.computers) as [string, any][]) {
          for (const userId of comp.connectedUser) phaserEvents.emit(Event.ITEM_USER_ADDED, userId, compId, ItemType.COMPUTER)
        }

        for (const msg of state.chatMessages) store.dispatch(pushChatMessage(msg))
        break
      }

      case OpCode.PLAYER_ADDED: {
        const { sessionId, player } = data as { sessionId: string; player: IPlayer }
        if (sessionId === this.mySessionId) break
        if (player.userId) store.dispatch(setPlayerUserId({ id: sessionId, userId: player.userId }))
        phaserEvents.emit(Event.PLAYER_UPDATED, 'x', player.x, sessionId)
        phaserEvents.emit(Event.PLAYER_UPDATED, 'y', player.y, sessionId)
        phaserEvents.emit(Event.PLAYER_UPDATED, 'anim', player.anim, sessionId)
        break
      }

      case OpCode.PLAYER_REMOVED: {
        const { sessionId } = data as { sessionId: string }
        this.joinedPlayerIds.delete(sessionId)
        const nameMap = store.getState().user.playerNameMap
        const playerName = nameMap[sessionId] ?? ''
        phaserEvents.emit(Event.PLAYER_LEFT, sessionId)
        this.webRTC?.deleteVideoStream(sessionId)
        this.webRTC?.deleteOnCalledVideoStream(sessionId)
        store.dispatch(pushPlayerLeftMessage(playerName))
        store.dispatch(removePlayerNameMap(sessionId))
        store.dispatch(removePlayerData(sessionId))
        if (playerName) store.dispatch(addToast({ type: 'leave', message: `${playerName} left the office` }))
        break
      }

      case OpCode.PLAYER_UPDATED: {
        const { sessionId, field, value } = data as { sessionId: string; field: string; value: any }
        if (sessionId === this.mySessionId) break
        phaserEvents.emit(Event.PLAYER_UPDATED, field, value, sessionId)

        if (field === 'name' && value !== '' && !this.joinedPlayerIds.has(sessionId)) {
          this.joinedPlayerIds.add(sessionId)
          const player: Partial<IPlayer> = { name: value as string }
          phaserEvents.emit(Event.PLAYER_JOINED, player, sessionId)
          store.dispatch(setPlayerNameMap({ id: sessionId, name: value as string }))
          store.dispatch(pushPlayerJoinedMessage(value as string))
          store.dispatch(addToast({ type: 'join', message: `${value} joined the office` }))
        }
        if (field === 'status') store.dispatch(setPlayerStatus({ id: sessionId, status: value as string }))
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
      case OpCode.DISCONNECT_STREAM:
        this.webRTC?.deleteOnCalledVideoStream(data.clientId)
        break
      case OpCode.STOP_SCREEN_SHARE: {
        const computerState = store.getState().computer
        computerState.shareScreenManager?.onUserLeft(data.clientId)
        break
      }
    }
  }

  private send(opCode: number, data: unknown = {}) {
    if (!this.matchId) return
    this.socket.sendMatchState(this.matchId, opCode, JSON.stringify(data))
  }

  updatePlayer(currentX: number, currentY: number, currentAnim: string) {
    this.send(OpCode.UPDATE_PLAYER, { x: currentX, y: currentY, anim: currentAnim })
  }

  updatePlayerName(currentName: string) {
    this.send(OpCode.UPDATE_PLAYER_NAME, { name: currentName })
  }

  updateStatus(status: PlayerStatus) {
    this.send(OpCode.UPDATE_STATUS, { status })
    store.dispatch(setMyStatus(status))
  }

  updateJobTitle(jobTitle: string) {
    this.send(OpCode.UPDATE_JOB_TITLE, { jobTitle })
    store.dispatch(setMyJobTitle(jobTitle))
  }

  readyToConnect() {
    this.send(OpCode.READY_TO_CONNECT)
    phaserEvents.emit(Event.MY_PLAYER_READY)
  }

  videoConnected() {
    this.send(OpCode.VIDEO_CONNECTED)
    phaserEvents.emit(Event.MY_PLAYER_VIDEO_CONNECTED)
  }

  playerStreamDisconnect(id: string) {
    this.send(OpCode.DISCONNECT_STREAM, { clientId: id })
    this.webRTC?.deleteVideoStream(id)
  }

  enterZone(zone: MeetingZone) {
    store.dispatch(setCurrentZone({ id: zone.id, label: zone.label }))
    store.dispatch(setMyStatus(PlayerStatus.IN_MEETING))
    this.send(OpCode.UPDATE_STATUS, { status: PlayerStatus.IN_MEETING })
  }

  leaveZone() {
    store.dispatch(setCurrentZone(null))
    store.dispatch(setMyStatus(PlayerStatus.AVAILABLE))
    this.send(OpCode.UPDATE_STATUS, { status: PlayerStatus.AVAILABLE })
  }

  async joinById(matchId: string) {
    await this.joinMatch(matchId)
  }

  // Joins a channel once. Joined channels deliver new messages in realtime, even when not open.
  private joinChannel(info: ConversationInfo & { target: string }): Promise<string> {
    const existing = this.channelJoins.get(info.key)
    if (existing) return existing
    store.dispatch(ensureConversation(info))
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

  private joinStarterChannels() {
    const seen = new Set<string>()
    for (const c of [...STARTER_CHANNELS, ...readChannelList()]) {
      if (seen.has(c.slug)) continue
      seen.add(c.slug)
      this.joinChannel({ key: roomKey(c.slug), kind: 'room', title: c.title, target: roomTarget(c.slug) }).catch(() => {})
    }
  }

  // Called with people in the office and saved contacts, so their DMs arrive in realtime.
  joinDirectMessages(people: { userId: string; name: string }[]) {
    for (const p of people) {
      this.joinChannel({ key: `dm:${p.userId}`, kind: 'dm', title: p.name, target: p.userId }).catch(() => {})
    }
  }

  // Opens a persistent channel (room) or direct message and loads its recent history.
  async openConversation(info: ConversationInfo & { target: string }) {
    if (store.getState().messages.conversations[info.key]?.loaded) return
    try {
      const channelId = await this.joinChannel(info)
      const list = await this.nakamaClient.listChannelMessages(this.session, channelId, 50, false)
      const messages = (list.messages ?? []).map(toChatItem).reverse()
      store.dispatch(setHistory({ key: info.key, messages }))
    } catch (e) {
      console.warn('Failed to open conversation', e)
      store.dispatch(addToast({ type: 'info', message: `Could not open ${info.title}. Try again.` }))
    }
  }

  async sendChatMessage(key: string, text: string) {
    const conv = store.getState().messages.conversations[key]
    const trimmed = text.trim()
    if (!conv?.channelId || !trimmed) return
    const myName = store.getState().user.savedProfile?.name ?? ''
    try {
      const ack = await this.socket.writeChatMessage(conv.channelId, { text: trimmed, name: myName })
      const myUserId = this.session.user_id!
      store.dispatch(receiveMessage({
        channelId: conv.channelId,
        item: {
          id: ack.message_id,
          senderId: myUserId,
          name: myName || 'Someone',
          text: trimmed,
          createdAt: Date.parse(ack.create_time) || Date.now(),
        },
        myUserId,
        myName,
      }))
    } catch (e) {
      console.warn('Failed to send message', e)
      store.dispatch(addToast({ type: 'info', message: 'Message not sent. Check your connection.' }))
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
