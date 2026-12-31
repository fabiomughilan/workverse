import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { IChatMessage } from '../../../types/IOfficeState'
import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'

export enum MessageType {
  PLAYER_JOINED,
  PLAYER_LEFT,
  REGULAR_MESSAGE,
}

export const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    chatMessages: new Array<{ messageType: MessageType; chatMessage: IChatMessage }>(),
    focused: false,
    showChat: false,
    unreadCount: 0,
  },
  reducers: {
    pushChatMessage: (state, action: PayloadAction<IChatMessage>) => {
      state.chatMessages.push({
        messageType: MessageType.REGULAR_MESSAGE,
        chatMessage: action.payload,
      })
      if (!state.showChat) state.unreadCount += 1
    },
    // What was said before I came in. It is not new, so it does not count as unread.
    // After a lost connection most of it is here already.
    loadChatMessages: (state, action: PayloadAction<IChatMessage[]>) => {
      const here = new Set(state.chatMessages.map(({ chatMessage: m }) => `${m.createdAt}|${m.author}|${m.content}`))
      for (const chatMessage of action.payload) {
        if (here.has(`${chatMessage.createdAt}|${chatMessage.author}|${chatMessage.content}`)) continue
        state.chatMessages.push({ messageType: MessageType.REGULAR_MESSAGE, chatMessage })
      }
    },
    pushPlayerJoinedMessage: (state, action: PayloadAction<string>) => {
      state.chatMessages.push({
        messageType: MessageType.PLAYER_JOINED,
        chatMessage: {
          createdAt: new Date().getTime(),
          author: action.payload,
          content: 'joined the lobby',
        } as IChatMessage,
      })
    },
    pushPlayerLeftMessage: (state, action: PayloadAction<string>) => {
      state.chatMessages.push({
        messageType: MessageType.PLAYER_LEFT,
        chatMessage: {
          createdAt: new Date().getTime(),
          author: action.payload,
          content: 'left the lobby',
        } as IChatMessage,
      })
    },
    setFocused: (state, action: PayloadAction<boolean>) => {
      const game = phaserGame.scene.keys.game as Game
      action.payload ? game.disableKeys() : game.enableKeys()
      state.focused = action.payload
    },
    setShowChat: (state, action: PayloadAction<boolean>) => {
      state.showChat = action.payload
      if (action.payload) state.unreadCount = 0
    },
    incrementUnread: (state) => {
      if (!state.showChat) state.unreadCount += 1
    },
    clearUnread: (state) => {
      state.unreadCount = 0
    },
  },
})

export const {
  pushChatMessage,
  loadChatMessages,
  pushPlayerJoinedMessage,
  pushPlayerLeftMessage,
  setFocused,
  setShowChat,
  incrementUnread,
  clearUnread,
} = chatSlice.actions

export default chatSlice.reducer
