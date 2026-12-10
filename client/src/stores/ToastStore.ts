import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export type ToastType = 'join' | 'leave' | 'zone' | 'info'

export interface Toast {
  id: string
  type: ToastType
  message: string
}

export const toastSlice = createSlice({
  name: 'toast',
  initialState: {
    toasts: [] as Toast[],
  },
  reducers: {
    addToast: (state, action: PayloadAction<Omit<Toast, 'id'>>) => {
      state.toasts.push({ ...action.payload, id: `${Date.now()}-${Math.random()}` })
    },
    removeToast: (state, action: PayloadAction<string>) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload)
    },
  },
})

export const { addToast, removeToast } = toastSlice.actions
export default toastSlice.reducer
