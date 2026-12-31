/// <reference path="./nakama-runtime.d.ts" />

import { readMembership } from './teams'
import { DEFAULT_MAP_ID, isMapId } from './maps'
import { leaveMeeting, Meetings, renameMember, updateMeeting } from './roomMeetings'
import { changeDesk, Desks, isDeskId, readDesks } from './desks'

// Movement reaches the room as one snapshot per tick (10 ticks per second).
const MATCH_TICK_RATE = 10
// A public room closes after 30 seconds with nobody in it, so the next visit creates
// a room with the team's current map.
const PUBLIC_CLOSE_AFTER_TICKS = 30 * MATCH_TICK_RATE

// Most players one public office holds. Above this, new visitors get another office.
export const PUBLIC_OFFICE_CAP = 100

export const OpCode = {
  // Client → Server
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
  // Client sends { to }. The server answers both people with { from, to, blocked }.
  WAVE: 14,
  // Client sends { deskId }, or null to give up the desk they have. The server answers with DESKS.
  CLAIM_DESK: 15,
  // Client sends { roomId, mic, camera, screen, board } to join a meeting room's meeting or change what
  // it shares there, or { roomId: null } to leave. The server answers everyone with MEETINGS.
  MEETING: 16,
  // Client sends { to } when it declines or cancels a call. Only that person gets DISCONNECT_STREAM.
  END_CALL: 17,
  // Server → Client only
  FULL_STATE: 50,
  // Positions of every player that moved since the last tick: { players: [{ sessionId, x, y, anim }] }
  SNAPSHOT: 60,
  // Who has which desk: { desks: { [deskId]: { userId, name } } }
  DESKS: 61,
  // The meetings going on now: { now, meetings: { [roomId]: Meeting } }
  MEETINGS: 62,
  PLAYER_ADDED: 51,
  PLAYER_REMOVED: 52,
  PLAYER_UPDATED: 53,
  COMPUTER_USER_ADDED: 54,
  COMPUTER_USER_REMOVED: 55,
  WHITEBOARD_USER_ADDED: 56,
  WHITEBOARD_USER_REMOVED: 57,
  CHAT_MESSAGE_ADDED: 58,
} as const

export interface PlayerState {
  userId: string
  name: string
  x: number
  y: number
  anim: string
  readyToConnect: boolean
  videoConnected: boolean
  status: string
  // Short text shown with the status, and when it ends (ms since epoch, 0 for no end time).
  statusNote: { text: string; until: number }
  jobTitle: string
}

interface ComputerState { connectedUser: string[] }
interface WhiteboardState { roomId: string; connectedUser: string[] }
interface ChatMessageState { author: string; createdAt: number; content: string }

// The client numbers items by their order in the map, and the match does not know
// which map items exist. These cover the largest map; spare ids are never used.
const MAX_COMPUTERS = 32
const MAX_WHITEBOARDS = 8

const STATUS_TEXT_MAX = 60
// One wave per person every two seconds.
const WAVE_GAP_TICKS = 2 * MATCH_TICK_RATE
// A desk change is saved to the database, so a double click counts once.
const DESK_GAP_TICKS = MATCH_TICK_RATE / 2

export interface MatchState {
  teamId: string
  players: Record<string, PlayerState>
  computers: Record<string, ComputerState>
  whiteboards: Record<string, WhiteboardState>
  chatMessages: ChatMessageState[]
  name: string
  description: string
  password: string | null
  isPublic: boolean
  mapId: string
  emptyTicks: number
  // Players whose position or animation changed since the last snapshot.
  moved: Record<string, true>
  // Needed to send a message to one person.
  presences: Record<string, nkruntime.Presence>
  lastWaveTick: Record<string, number>
  desks: Desks
  lastDeskTick: Record<string, number>
  meetings: Meetings
  // People coming back on a new connection while the office still has their old one: new -> old.
  returning: Record<string, string>
}

function generateRoomId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let r = ''
  for (let i = 0; i < 12; i++) r += chars[Math.floor(Math.random() * chars.length)]
  return r
}

function send(dispatcher: nkruntime.MatchDispatcher, opCode: number, data: unknown, presences: nkruntime.Presence[] | null = null) {
  dispatcher.broadcastMessage(opCode, JSON.stringify(data), presences)
}

function sendMeetings(dispatcher: nkruntime.MatchDispatcher, state: MatchState) {
  send(dispatcher, OpCode.MEETINGS, { now: Date.now(), meetings: state.meetings })
}

export const matchInit: nkruntime.MatchInitFunction<MatchState> = (_ctx, _logger, _nk, params) => {
  const name = params['name'] ?? 'Public Lobby'
  const description = params['description'] ?? ''
  const password = params['password'] ?? null
  const isPublic = params['isPublic'] === 'true'
  const teamId = params['teamId'] ?? ''
  const mapId = isMapId(params['mapId']) ? params['mapId'] : DEFAULT_MAP_ID

  const computers: Record<string, ComputerState> = {}
  for (let i = 0; i < MAX_COMPUTERS; i++) computers[String(i)] = { connectedUser: [] }

  const whiteboards: Record<string, WhiteboardState> = {}
  for (let i = 0; i < MAX_WHITEBOARDS; i++) whiteboards[String(i)] = { roomId: generateRoomId(), connectedUser: [] }

  const state: MatchState = { teamId: teamId, players: {}, computers: computers, whiteboards: whiteboards, chatMessages: [], name: name, description: description, password: password, isPublic: isPublic, mapId: mapId, emptyTicks: 0, moved: {}, presences: {}, lastWaveTick: {}, desks: {}, lastDeskTick: {}, meetings: {}, returning: {} }
  const label = JSON.stringify({ name: name, description: description, hasPassword: !!password, public: isPublic, teamId: teamId, mapId: mapId })
  return { state: state, tickRate: MATCH_TICK_RATE, label: label }
}

export const matchJoinAttempt: nkruntime.MatchJoinAttemptFunction<MatchState> = (_ctx, _logger, nk, _dispatcher, _tick, state, presence, metadata) => {
  if (!readMembership(nk, state.teamId, presence.userId)) {
    return { state: state, accept: false, rejectMessage: 'You are not a member of this team' }
  }
  const was = metadata['was']
  const returning = typeof was === 'string' && state.players[was]?.userId === presence.userId
  if (state.isPublic && !returning && Object.keys(state.players).length >= PUBLIC_OFFICE_CAP) {
    return { state: state, accept: false, rejectMessage: 'This office is full. Try again in a moment.' }
  }
  if (state.password) {
    const incoming = metadata['password'] as string | undefined
    if (!incoming) return { state: state, accept: false, rejectMessage: 'Password is required' }
    if (!nk.bcryptCompare(incoming, state.password)) return { state: state, accept: false, rejectMessage: 'Password is incorrect' }
  }
  if (returning) state.returning[presence.sessionId] = was
  return { state: state, accept: true }
}

// Takes someone off the computers and whiteboards they were using.
function leaveItems(dispatcher: nkruntime.MatchDispatcher, state: MatchState, sid: string) {
  for (const id of Object.keys(state.computers)) {
    const comp = state.computers[id]
    if (!comp.connectedUser.includes(sid)) continue
    comp.connectedUser = comp.connectedUser.filter((user) => user !== sid)
    send(dispatcher, OpCode.COMPUTER_USER_REMOVED, { computerId: id, sessionId: sid })
  }
  for (const id of Object.keys(state.whiteboards)) {
    const wb = state.whiteboards[id]
    if (!wb.connectedUser.includes(sid)) continue
    wb.connectedUser = wb.connectedUser.filter((user) => user !== sid)
    send(dispatcher, OpCode.WHITEBOARD_USER_REMOVED, { whiteboardId: id, sessionId: sid })
  }
}

function forget(state: MatchState, sid: string) {
  delete state.players[sid]
  delete state.presences[sid]
  delete state.lastWaveTick[sid]
  delete state.lastDeskTick[sid]
}

export const matchJoin: nkruntime.MatchJoinFunction<MatchState> = (_ctx, logger, nk, dispatcher, _tick, state, presences) => {
  // Read again each time, as desks are also claimed in the team's other rooms.
  try { state.desks = readDesks(nk, state.teamId) } catch (e) { logger.error(`Could not read desks: ${e}`) }
  for (const p of presences) {
    // Someone whose connection dropped carries on where they were, so nobody sees them twice.
    const was = state.returning[p.sessionId]
    delete state.returning[p.sessionId]
    const before = was ? state.players[was] : undefined
    let inMeeting = false
    if (before) {
      leaveItems(dispatcher, state, was)
      forget(state, was)
      inMeeting = renameMember(state.meetings, was, p.sessionId)
    }
    state.presences[p.sessionId] = p
    state.players[p.sessionId] = before ?? {
      userId: p.userId, name: '', x: 705, y: 500, anim: 'adam_idle_down',
      readyToConnect: false, videoConnected: false,
      status: 'available', statusNote: { text: '', until: 0 }, jobTitle: '',
    }
    send(dispatcher, OpCode.SEND_ROOM_DATA, { id: p.sessionId, name: state.name, description: state.description }, [p])
    send(dispatcher, OpCode.FULL_STATE, {
      players: state.players, computers: state.computers,
      whiteboards: state.whiteboards, chatMessages: state.chatMessages, desks: state.desks,
      meetings: state.meetings, now: Date.now(),
      mySessionId: p.sessionId, back: !!before,
    }, [p])
    if (before) send(dispatcher, OpCode.PLAYER_REMOVED, { sessionId: was, back: true })
    send(dispatcher, OpCode.PLAYER_ADDED, { sessionId: p.sessionId, player: state.players[p.sessionId], back: !!before })
    if (inMeeting) sendMeetings(dispatcher, state)
  }
  return { state: state }
}

export const matchLeave: nkruntime.MatchLeaveFunction<MatchState> = (_ctx, _logger, _nk, dispatcher, _tick, state, presences) => {
  for (const p of presences) {
    delete state.returning[p.sessionId]
    // The old connection of someone who is already back.
    if (!state.players[p.sessionId]) continue
    forget(state, p.sessionId)
    leaveItems(dispatcher, state, p.sessionId)
    send(dispatcher, OpCode.PLAYER_REMOVED, { sessionId: p.sessionId })
    if (leaveMeeting(state.meetings, p.sessionId)) sendMeetings(dispatcher, state)
  }
  return { state: state }
}

// Nakama passes match data to the runtime as an ArrayBuffer, not a string. The runtime has no
// TextDecoder, so the UTF-8 bytes are decoded here. Before this, every client message was dropped.
function matchDataText(data: unknown): string {
  if (typeof data === 'string') return data
  const bytes = new Uint8Array(data as ArrayBuffer)
  let out = ''
  let i = 0
  while (i < bytes.length) {
    const c = bytes[i++]
    let cp: number
    if (c < 0x80) cp = c
    else if (c < 0xe0) cp = ((c & 0x1f) << 6) | (bytes[i++] & 0x3f)
    else if (c < 0xf0) cp = ((c & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)
    else cp = ((c & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)
    if (cp < 0x10000) {
      out += String.fromCharCode(cp)
    } else {
      cp -= 0x10000
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff))
    }
  }
  return out
}

export const matchLoop: nkruntime.MatchLoopFunction<MatchState> = (_ctx, logger, nk, dispatcher, tick, state, messages) => {
  for (const msg of messages) {
    const sid = msg.sender.sessionId
    let data: any = {}
    try { data = JSON.parse(matchDataText(msg.data)) } catch { continue }

    switch (msg.opCode) {
      case OpCode.UPDATE_PLAYER: {
        const p = state.players[sid]
        if (!p) break
        // Position and animation go out in the tick snapshot, not one message per change.
        const before = p.x + '|' + p.y + '|' + p.anim
        if (typeof data.x === 'number') p.x = data.x
        if (typeof data.y === 'number') p.y = data.y
        if (typeof data.anim === 'string') p.anim = data.anim
        if (before !== p.x + '|' + p.y + '|' + p.anim) state.moved[sid] = true
        break
      }
      case OpCode.UPDATE_PLAYER_NAME: {
        const p = state.players[sid]
        if (!p || !data.name) break
        p.name = data.name
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: 'name', value: data.name })
        const desk = Object.values(state.desks).find((d) => d.userId === p.userId)
        if (desk && desk.name !== data.name) {
          desk.name = data.name
          send(dispatcher, OpCode.DESKS, { desks: state.desks })
        }
        break
      }
      case OpCode.UPDATE_STATUS: {
        const p = state.players[sid]
        if (!p || !data.status) break
        p.status = data.status
        // A client that sends no note is setting a plain status, so any old note is cleared.
        const note = data.statusNote ?? {}
        p.statusNote = {
          text: typeof note.text === 'string' ? note.text.trim().slice(0, STATUS_TEXT_MAX) : '',
          until: typeof note.until === 'number' ? note.until : 0,
        }
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: 'status', value: data.status })
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: 'statusNote', value: p.statusNote })
        break
      }
      case OpCode.WAVE: {
        const target = state.players[data.to]
        const targetPresence = state.presences[data.to]
        const senderPresence = state.presences[sid]
        if (!target || !targetPresence || !senderPresence || data.to === sid) break
        const last = state.lastWaveTick[sid]
        if (last !== undefined && tick - last < WAVE_GAP_TICKS) break
        state.lastWaveTick[sid] = tick
        const blocked = target.status === 'dnd'
        send(dispatcher, OpCode.WAVE, { from: sid, to: data.to, blocked: blocked }, blocked ? [senderPresence] : [senderPresence, targetPresence])
        break
      }
      case OpCode.CLAIM_DESK: {
        const p = state.players[sid]
        if (!p || (data.deskId !== null && !isDeskId(data.deskId))) break
        const last = state.lastDeskTick[sid]
        if (last !== undefined && tick - last < DESK_GAP_TICKS) break
        state.lastDeskTick[sid] = tick
        // An error here would close the office for everyone in it.
        try { state.desks = changeDesk(nk, state.teamId, p.userId, data.deskId) } catch (e) { logger.error(`Could not save a desk: ${e}`) }
        send(dispatcher, OpCode.DESKS, { desks: state.desks })
        break
      }
      case OpCode.MEETING: {
        if (state.players[sid] && updateMeeting(state.meetings, sid, data, generateRoomId)) sendMeetings(dispatcher, state)
        break
      }
      case OpCode.UPDATE_JOB_TITLE: {
        const p = state.players[sid]
        if (!p) break
        p.jobTitle = data.jobTitle ?? ''
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: 'jobTitle', value: p.jobTitle })
        break
      }
      case OpCode.READY_TO_CONNECT: {
        const p = state.players[sid]
        if (!p) break
        p.readyToConnect = true
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: 'readyToConnect', value: true })
        break
      }
      case OpCode.VIDEO_CONNECTED: {
        const p = state.players[sid]
        if (!p) break
        p.videoConnected = true
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: 'videoConnected', value: true })
        break
      }
      case OpCode.CONNECT_TO_COMPUTER: {
        const comp = state.computers[data.computerId]
        if (!comp || comp.connectedUser.includes(sid)) break
        comp.connectedUser.push(sid)
        send(dispatcher, OpCode.COMPUTER_USER_ADDED, { computerId: data.computerId, sessionId: sid })
        break
      }
      case OpCode.DISCONNECT_FROM_COMPUTER: {
        const comp = state.computers[data.computerId]
        if (!comp) break
        comp.connectedUser = comp.connectedUser.filter(id => id !== sid)
        send(dispatcher, OpCode.COMPUTER_USER_REMOVED, { computerId: data.computerId, sessionId: sid })
        break
      }
      case OpCode.STOP_SCREEN_SHARE:
        send(dispatcher, OpCode.STOP_SCREEN_SHARE, { clientId: sid, computerId: data.computerId })
        break
      case OpCode.CONNECT_TO_WHITEBOARD: {
        const wb = state.whiteboards[data.whiteboardId]
        if (!wb || wb.connectedUser.includes(sid)) break
        wb.connectedUser.push(sid)
        send(dispatcher, OpCode.WHITEBOARD_USER_ADDED, { whiteboardId: data.whiteboardId, sessionId: sid })
        break
      }
      case OpCode.DISCONNECT_FROM_WHITEBOARD: {
        const wb = state.whiteboards[data.whiteboardId]
        if (!wb) break
        wb.connectedUser = wb.connectedUser.filter(id => id !== sid)
        send(dispatcher, OpCode.WHITEBOARD_USER_REMOVED, { whiteboardId: data.whiteboardId, sessionId: sid })
        break
      }
      case OpCode.ADD_CHAT_MESSAGE: {
        const p = state.players[sid]
        if (!p || !data.content) break
        const chatMsg: ChatMessageState = { author: p.name || sid, createdAt: Date.now(), content: data.content }
        state.chatMessages.push(chatMsg)
        if (state.chatMessages.length > 50) state.chatMessages.shift()
        send(dispatcher, OpCode.CHAT_MESSAGE_ADDED, chatMsg)
        send(dispatcher, OpCode.ADD_CHAT_MESSAGE, { clientId: sid, content: data.content })
        break
      }
      case OpCode.DISCONNECT_STREAM:
        send(dispatcher, OpCode.DISCONNECT_STREAM, { clientId: sid })
        break
      case OpCode.END_CALL: {
        const to = state.presences[data.to]
        if (to) send(dispatcher, OpCode.DISCONNECT_STREAM, { clientId: sid }, [to])
        break
      }
    }
  }
  const moved = Object.keys(state.moved)
    .filter((sid) => state.players[sid])
    .map((sid) => ({ sessionId: sid, x: state.players[sid].x, y: state.players[sid].y, anim: state.players[sid].anim }))
  state.moved = {}
  if (moved.length) send(dispatcher, OpCode.SNAPSHOT, { players: moved })

  if (state.isPublic) {
    state.emptyTicks = Object.keys(state.players).length === 0 ? state.emptyTicks + 1 : 0
    if (state.emptyTicks >= PUBLIC_CLOSE_AFTER_TICKS) return null
  }
  return { state: state }
}

export const matchTerminate: nkruntime.MatchTerminateFunction<MatchState> = (_ctx, _l, _nk, _d, _t, state) => ({ state: state })

// Someone in the office, for people who have not joined it yet.
export interface OfficePerson {
  userId: string
  name: string
  jobTitle: string
  status: string
  statusNote: { text: string; until: number }
}

// Answers with who is inside. People still on the join screen have no name yet, so they are left out.
export const matchSignal: nkruntime.MatchSignalFunction<MatchState> = (_ctx, _l, _nk, _d, _t, state) => {
  const people: OfficePerson[] = []
  for (const p of Object.values(state.players)) {
    if (!p.name || people.some((q) => q.userId === p.userId)) continue
    people.push({ userId: p.userId, name: p.name, jobTitle: p.jobTitle, status: p.status, statusNote: p.statusNote })
  }
  return { state: state, data: JSON.stringify(people) }
}
