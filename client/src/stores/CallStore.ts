import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export interface Caller {
  userId: string
  name: string
}

interface CallState {
  // Calls between people in the same office, by call id (web/WebRTC.ts).
  incoming: string[]
  outgoing: string[]
  // Someone elsewhere who I am calling. I enter the office, their devices ring, and then they come in.
  ringing: (Caller & { stage: 'entering' | 'ringing' | 'coming' }) | null
  // Someone in an office I am not in who is calling me.
  ringingMe: Caller | null
  // The call I accepted. It starts once I am in the caller's office.
  joining: (Caller & { roomId: string }) | null
}

const initialState: CallState = { incoming: [], outgoing: [], ringing: null, ringingMe: null, joining: null }

export const callSlice = createSlice({
  name: 'call',
  initialState,
  reducers: {
    callStarted: (state, action: PayloadAction<{ list: 'incoming' | 'outgoing'; id: string }>) => {
      const { list, id } = action.payload
      if (!state[list].includes(id)) state[list].push(id)
    },
    callEnded: (state, action: PayloadAction<{ list: 'incoming' | 'outgoing'; id: string }>) => {
      const { list, id } = action.payload
      state[list] = state[list].filter((x) => x !== id)
    },
    setRinging: (state, action: PayloadAction<CallState['ringing']>) => {
      state.ringing = action.payload
    },
    setRingingMe: (state, action: PayloadAction<Caller | null>) => {
      state.ringingMe = action.payload
    },
    setJoiningCall: (state, action: PayloadAction<CallState['joining']>) => {
      state.joining = action.payload
    },
  },
})

export const { callStarted, callEnded, setRinging, setRingingMe, setJoiningCall } = callSlice.actions
export default callSlice.reducer
