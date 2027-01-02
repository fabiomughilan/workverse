import { createSlice, PayloadAction } from '@reduxjs/toolkit'

// Alerts on this device while Workverse is closed.
// none: not possible here, or not known yet. home-screen: an iPhone allows them only after Workverse
// is added to the Home Screen. blocked: turned down in the browser, which only the person can undo.
export type AlertState = 'none' | 'off' | 'on' | 'blocked' | 'home-screen'

export const alertSlice = createSlice({
  name: 'alert',
  initialState: { state: 'none' as AlertState, changing: false },
  reducers: {
    setAlertState: (state, action: PayloadAction<AlertState>) => {
      state.state = action.payload
    },
    setAlertsChanging: (state, action: PayloadAction<boolean>) => {
      state.changing = action.payload
    },
  },
})

export const { setAlertState, setAlertsChanging } = alertSlice.actions
export default alertSlice.reducer
