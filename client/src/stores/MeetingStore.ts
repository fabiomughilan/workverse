import { createSlice, PayloadAction } from '@reduxjs/toolkit'

// What someone in a meeting has on.
export interface MeetingMember { mic: boolean; camera: boolean; screen: boolean; board: boolean }

export interface Meeting {
  // On this computer's clock.
  startedAt: number
  boardId: string
  members: Record<string, MeetingMember>
}

export const meetingSlice = createSlice({
  name: 'meeting',
  initialState: {
    // The meetings going on, by room. Null while a server that does not know about them runs the office.
    meetings: null as Record<string, Meeting> | null,
    // My id among the members.
    myId: '',
    // The room whose meeting I am in, and its name.
    room: null as { id: string; label: string } | null,
    // Whether I have the meeting's whiteboard open, or am sharing my screen.
    boardOpen: false,
    sharing: false,
    // What the people I am on a call with send, by their call id.
    streams: {} as Record<string, MediaStream>,
  },
  reducers: {
    setMeetings: (state, action: PayloadAction<{ meetings: Record<string, Meeting> | null; now: number; myId: string }>) => {
      const { meetings, now, myId } = action.payload
      // The server's clock can be off from ours.
      const ahead = Date.now() - now
      state.meetings = meetings && Object.fromEntries(Object.entries(meetings).map(([id, m]) => [id, { ...m, startedAt: m.startedAt + ahead }]))
      state.myId = myId
    },
    setMeetingRoom: (state, action: PayloadAction<{ id: string; label: string } | null>) => {
      state.room = action.payload
      state.boardOpen = false
    },
    setBoardOpen: (state, action: PayloadAction<boolean>) => {
      state.boardOpen = action.payload
    },
    setSharing: (state, action: PayloadAction<boolean>) => {
      state.sharing = action.payload
    },
    setCallStream: (state, action: PayloadAction<{ id: string; stream: MediaStream | null }>) => {
      const { id, stream } = action.payload
      if (stream) state.streams[id] = stream
      else delete state.streams[id]
    },
  },
})

export const { setMeetings, setMeetingRoom, setBoardOpen, setSharing, setCallStream } = meetingSlice.actions

export default meetingSlice.reducer
