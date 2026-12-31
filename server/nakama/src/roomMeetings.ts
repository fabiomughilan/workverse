// The meetings going on in an office's meeting rooms. Each room has at most one, which starts with the
// first person and ends with the last. The client names the rooms and makes the calls between people.

const ROOM_ID = /^[a-z][\w-]{0,39}$/i

// What someone in a meeting has on.
export interface MeetingMember { mic: boolean; camera: boolean; screen: boolean; board: boolean }
export interface Meeting {
  startedAt: number
  // Its own whiteboard.
  boardId: string
  members: Record<string, MeetingMember>
}
export type Meetings = Record<string, Meeting>

// Takes someone out of the meeting they are in, unless it is in `except`. True if they were in one.
export function leaveMeeting(meetings: Meetings, sessionId: string, except?: string): boolean {
  for (const roomId of Object.keys(meetings)) {
    if (roomId === except || !meetings[roomId].members[sessionId]) continue
    delete meetings[roomId].members[sessionId]
    if (Object.keys(meetings[roomId].members).length === 0) delete meetings[roomId]
    return true
  }
  return false
}

// Keeps someone in their meeting when their connection changes. True if they were in one.
export function renameMember(meetings: Meetings, from: string, to: string): boolean {
  for (const meeting of Object.values(meetings)) {
    if (!meeting.members[from]) continue
    meeting.members[to] = meeting.members[from]
    delete meeting.members[from]
    return true
  }
  return false
}

// Joins a room's meeting, changes what this person has on in it, or leaves for a null room.
// True if anything changed.
export function updateMeeting(meetings: Meetings, sessionId: string, data: any, newBoardId: () => string): boolean {
  if (data.roomId === null) return leaveMeeting(meetings, sessionId)
  if (typeof data.roomId !== 'string' || !ROOM_ID.test(data.roomId)) return false
  leaveMeeting(meetings, sessionId, data.roomId)
  if (!Object.prototype.hasOwnProperty.call(meetings, data.roomId)) {
    meetings[data.roomId] = { startedAt: Date.now(), boardId: newBoardId(), members: {} }
  }
  meetings[data.roomId].members[sessionId] = {
    mic: data.mic === true, camera: data.camera === true, screen: data.screen === true, board: data.board === true,
  }
  return true
}
