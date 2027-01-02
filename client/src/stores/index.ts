import { enableMapSet } from 'immer'
import { configureStore } from '@reduxjs/toolkit'
import userReducer from './UserStore'
import computerReducer from './ComputerStore'
import whiteboardReducer from './WhiteboardStore'
import chatReducer from './ChatStore'
import roomReducer from './RoomStore'
import toastReducer from './ToastStore'
import messagesReducer from './MessagesStore'
import accountReducer from './AccountStore'
import deskReducer from './DeskStore'
import hintReducer from './HintStore'
import meetingReducer from './MeetingStore'
import callReducer from './CallStore'
import alertReducer from './AlertStore'

enableMapSet()

const store = configureStore({
  reducer: {
    user: userReducer,
    computer: computerReducer,
    whiteboard: whiteboardReducer,
    chat: chatReducer,
    room: roomReducer,
    toast: toastReducer,
    messages: messagesReducer,
    account: accountReducer,
    desk: deskReducer,
    hint: hintReducer,
    meeting: meetingReducer,
    call: callReducer,
    alert: alertReducer,
  },
  // Temporary disable serialize check for redux as we store MediaStream in ComputerStore.
  // https://stackoverflow.com/a/63244831
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
})

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch

export default store
