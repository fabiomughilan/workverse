import { createSlice, PayloadAction } from '@reduxjs/toolkit'

// Persistent channels and direct messages backed by Nakama realtime chat.
// Room channels (kind 'room') are shared by name; DMs (kind 'dm') are per pair of users.

export interface ChatItem {
  id: string
  senderId: string
  name: string
  text: string
  createdAt: number
}

export interface Conversation {
  key: string
  kind: 'room' | 'dm'
  title: string
  channelId?: string
  messages: ChatItem[]
  unread: number
  mentions: number
  loaded: boolean
}

export interface ConversationInfo {
  key: string
  kind: 'room' | 'dm'
  title: string
}

interface MessagesState {
  open: boolean
  activeKey: string | null
  conversations: Record<string, Conversation>
  channelKeys: Record<string, string>
}

// Starter channels. Their Nakama chat names are shared by every Workverse user.
export const STARTER_CHANNELS = [
  { slug: 'general', title: 'General' },
  { slug: 'standup', title: 'Standup' },
  { slug: 'random', title: 'Random' },
]

// Custom channels are remembered per team.
export function channelsStorageKey(teamId: string) {
  return `workverse_channels:${teamId}`
}

export interface ChannelEntry { slug: string; title: string }

export function readChannelList(teamId: string): ChannelEntry[] {
  try {
    const raw = localStorage.getItem(channelsStorageKey(teamId))
    return raw ? (JSON.parse(raw) as ChannelEntry[]) : []
  } catch {
    return []
  }
}

// Channels are scoped to a team, so each team has its own General, Standup, and Random.
export function roomKey(teamId: string, slug: string) {
  return `room:${teamId}:${slug}`
}

export function roomTarget(teamId: string, slug: string) {
  return `workverse-${teamId}-${slug}`
}

function mentionsMe(text: string, myName: string) {
  return myName !== '' && text.toLowerCase().includes(`@${myName.toLowerCase()}`)
}

export const messagesSlice = createSlice({
  name: 'messages',
  initialState: {
    open: false,
    activeKey: null,
    conversations: {},
    channelKeys: {},
  } as MessagesState,
  reducers: {
    setMessagesOpen: (state, action: PayloadAction<boolean>) => {
      state.open = action.payload
      if (action.payload && state.activeKey && state.conversations[state.activeKey]) {
        const conv = state.conversations[state.activeKey]
        conv.unread = 0
        conv.mentions = 0
      }
    },
    ensureConversation: (state, action: PayloadAction<ConversationInfo>) => {
      const info = action.payload
      if (!state.conversations[info.key]) {
        state.conversations[info.key] = {
          key: info.key, kind: info.kind, title: info.title,
          messages: [], unread: 0, mentions: 0, loaded: false,
        }
      } else {
        state.conversations[info.key].title = info.title
      }
    },
    setActiveConversation: (state, action: PayloadAction<string | null>) => {
      state.activeKey = action.payload
      const conv = action.payload ? state.conversations[action.payload] : undefined
      if (conv) {
        conv.unread = 0
        conv.mentions = 0
      }
    },
    setChannelId: (state, action: PayloadAction<{ key: string; channelId: string }>) => {
      const { key, channelId } = action.payload
      const conv = state.conversations[key]
      if (!conv) return
      conv.channelId = channelId
      state.channelKeys[channelId] = key
    },
    setHistory: (state, action: PayloadAction<{ key: string; messages: ChatItem[] }>) => {
      const conv = state.conversations[action.payload.key]
      if (!conv) return
      const byId = new Map<string, ChatItem>()
      for (const m of [...action.payload.messages, ...conv.messages]) byId.set(m.id, m)
      conv.messages = [...byId.values()].sort((a, b) => a.createdAt - b.createdAt)
      conv.loaded = true
    },
    receiveMessage: (
      state,
      action: PayloadAction<{ channelId: string; item: ChatItem; myUserId: string; myName: string }>
    ) => {
      const { channelId, item, myUserId, myName } = action.payload
      const key = state.channelKeys[channelId]
      if (!key) return
      const conv = state.conversations[key]
      if (!conv || conv.messages.some((m) => m.id === item.id)) return
      conv.messages.push(item)
      if (conv.messages.length > 200) conv.messages.shift()
      const isMine = item.senderId === myUserId
      const viewing = state.open && state.activeKey === key
      if (!isMine && !viewing) {
        conv.unread += 1
        if (mentionsMe(item.text, myName)) conv.mentions += 1
      }
    },
  },
})

export const {
  setMessagesOpen,
  ensureConversation,
  setActiveConversation,
  setChannelId,
  setHistory,
  receiveMessage,
} = messagesSlice.actions

export default messagesSlice.reducer
