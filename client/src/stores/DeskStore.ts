import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export type DeskOwners = Record<string, { userId: string; name: string }>

export const deskSlice = createSlice({
  name: 'desk',
  initialState: {
    // Who has which desk. Null while a server that does not know about desks runs the office.
    owners: null as DeskOwners | null,
    myDesk: null as string | null,
    // The desks this office has. Mine can be in the team's previous office.
    here: [] as string[],
    // The desk I am sitting at.
    seat: null as string | null,
  },
  reducers: {
    setDeskOwners: (state, action: PayloadAction<{ owners: DeskOwners | null; myUserId: string }>) => {
      const { owners, myUserId } = action.payload
      state.owners = owners
      state.myDesk = Object.keys(owners ?? {}).find((id) => owners![id].userId === myUserId) ?? null
    },
    setDesksHere: (state, action: PayloadAction<string[]>) => {
      state.here = action.payload
      state.seat = null
    },
    setDeskSeat: (state, action: PayloadAction<string | null>) => {
      state.seat = action.payload
    },
  },
})

export const { setDeskOwners, setDesksHere, setDeskSeat } = deskSlice.actions

export default deskSlice.reducer
