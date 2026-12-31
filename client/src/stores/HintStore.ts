import { createSlice, PayloadAction } from '@reduxjs/toolkit'

// What E and R do right now. Null when the key does nothing here.
export type KeyHints = { e: string | null; r: string | null }

export const hintSlice = createSlice({
  name: 'hint',
  initialState: { e: null, r: null } as KeyHints,
  reducers: {
    setKeyHints: (_state, action: PayloadAction<KeyHints>) => action.payload,
  },
})

export const { setKeyHints } = hintSlice.actions

export default hintSlice.reducer
