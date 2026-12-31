import { createSlice, PayloadAction } from '@reduxjs/toolkit'

// Persistent channels and direct messages backed by Nakama realtime chat.
// Room channels (kind 'room') are shared by name; DMs (kind 'dm') are per pair of users.

export interface Quote {
  id: string
  name: string
  text: string
}

export interface ChatItem {
  id: string
  senderId: string
  name: string
  text: string
  createdAt: number
  // Emoji -> the people who reacted with it.
  reactions?: Record<string, string[]>
  replyTo?: Quote
  edited?: boolean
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
  // Where older messages continue. Empty when there are none.
  older?: string
  // The first message that arrived while you were away. The "New" line sits above it.
  newFromId?: string
}

export interface ConversationInfo {
  key: string
  kind: 'room' | 'dm'
  title: string
}

// Kept in this browser for each person (utils/chatMemory.ts).
export interface ChatMemory {
  // Messages from before this moment count as read.
  since: number
  // Conversation -> time of the newest message you have seen.
  readAt: Record<string, number>
  pinned: string[]
}

interface MessagesState {
  open: boolean
  activeKey: string | null
  // The conversation that is on screen right now.
  viewing: string | null
  // A message to scroll to, chosen in search.
  jumpTo: string | null
  conversations: Record<string, Conversation>
  channelKeys: Record<string, string>
  // The team's own channels, by team.
  channels: Record<string, ChannelEntry[]>
  memory: ChatMemory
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

export function mentionsMe(text: string, myName: string) {
  return myName !== '' && text.toLowerCase().includes(`@${myName.toLowerCase()}`)
}

function markRead(state: MessagesState, conv: Conversation) {
  conv.unread = 0
  conv.mentions = 0
  const last = conv.messages[conv.messages.length - 1]
  if (last && last.createdAt > (state.memory.readAt[conv.key] ?? state.memory.since)) state.memory.readAt[conv.key] = last.createdAt
}

function byTime(a: ChatItem, b: ChatItem) {
  return a.createdAt - b.createdAt
}

export const messagesSlice = createSlice({
  name: 'messages',
  initialState: {
    open: false,
    activeKey: null,
    viewing: null,
    jumpTo: null,
    conversations: {},
    channelKeys: {},
    channels: {},
    memory: { since: Date.now(), readAt: {}, pinned: [] },
  } as MessagesState,
  reducers: {
    setMessagesOpen: (state, action: PayloadAction<boolean>) => {
      state.open = action.payload
    },
    setChatMemory: (state, action: PayloadAction<ChatMemory>) => {
      state.memory = action.payload
    },
    togglePinned: (state, action: PayloadAction<string>) => {
      const { pinned } = state.memory
      state.memory.pinned = pinned.includes(action.payload) ? pinned.filter((k) => k !== action.payload) : [...pinned, action.payload]
    },
    setTeamChannels: (state, action: PayloadAction<{ teamId: string; channels: ChannelEntry[] }>) => {
      state.channels[action.payload.teamId] = action.payload.channels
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
    },
    setJumpTo: (state, action: PayloadAction<string | null>) => {
      state.jumpTo = action.payload
    },
    // Called when a conversation comes on screen, and with null when it leaves.
    viewConversation: (state, action: PayloadAction<string | null>) => {
      const left = state.viewing && state.viewing !== action.payload ? state.conversations[state.viewing] : undefined
      if (left) left.newFromId = undefined
      state.viewing = action.payload
      const conv = action.payload ? state.conversations[action.payload] : undefined
      if (conv) markRead(state, conv)
    },
    setChannelId: (state, action: PayloadAction<{ key: string; channelId: string }>) => {
      const { key, channelId } = action.payload
      const conv = state.conversations[key]
      if (!conv) return
      conv.channelId = channelId
      state.channelKeys[channelId] = key
    },
    // The newest messages, or with `more` the ones before those already here.
    setHistory: (
      state,
      action: PayloadAction<{ key: string; messages: ChatItem[]; older: string; more?: boolean; myUserId: string; myName: string }>
    ) => {
      const { key, messages, older, more, myUserId, myName } = action.payload
      const conv = state.conversations[key]
      if (!conv) return
      const byId = new Map<string, ChatItem>()
      for (const m of [...messages, ...conv.messages]) byId.set(m.id, m)
      conv.messages = [...byId.values()].sort(byTime)
      conv.older = older
      if (more) return
      conv.loaded = true
      const seen = state.memory.readAt[key] ?? state.memory.since
      const missed = conv.messages.filter((m) => m.senderId !== myUserId && m.createdAt > seen)
      conv.unread = missed.length
      conv.mentions = missed.filter((m) => mentionsMe(m.text, myName)).length
      conv.newFromId = missed[0]?.id
      if (state.viewing === key) markRead(state, conv)
    },
    receiveMessage: (
      state,
      // away: the browser tab is in the background, so nothing on screen has been seen.
      action: PayloadAction<{ channelId: string; item: ChatItem; myUserId: string; myName: string; away?: boolean }>
    ) => {
      const { channelId, item, myUserId, myName, away } = action.payload
      const key = state.channelKeys[channelId]
      if (!key) return
      const conv = state.conversations[key]
      if (!conv || conv.messages.some((m) => m.id === item.id)) return
      conv.messages.push(item)
      const isMine = item.senderId === myUserId
      if (isMine) conv.newFromId = undefined
      if (isMine || (state.viewing === key && !away)) {
        markRead(state, conv)
        return
      }
      if (conv.unread === 0) conv.newFromId = item.id
      conv.unread += 1
      if (mentionsMe(item.text, myName)) conv.mentions += 1
    },
    // An edit or a reaction. The message keeps its place.
    updateMessage: (state, action: PayloadAction<{ channelId: string; item: ChatItem }>) => {
      const { channelId, item } = action.payload
      const m = state.conversations[state.channelKeys[channelId]]?.messages.find((x) => x.id === item.id)
      if (m) Object.assign(m, { text: item.text, reactions: item.reactions, edited: item.edited })
    },
    removeMessage: (state, action: PayloadAction<{ channelId: string; id: string }>) => {
      const conv = state.conversations[state.channelKeys[action.payload.channelId]]
      if (!conv) return
      const at = conv.messages.findIndex((m) => m.id === action.payload.id)
      if (at < 0) return
      const [gone] = conv.messages.splice(at, 1)
      if (conv.unread > 0 && gone.createdAt > (state.memory.readAt[conv.key] ?? state.memory.since)) conv.unread -= 1
      if (conv.newFromId === gone.id) conv.newFromId = conv.unread > 0 ? conv.messages[at]?.id : undefined
    },
    // Shows a reaction at once. The server's answer replaces it.
    toggleReaction: (state, action: PayloadAction<{ key: string; id: string; emoji: string; userId: string }>) => {
      const { key, id, emoji, userId } = action.payload
      const m = state.conversations[key]?.messages.find((x) => x.id === id)
      if (!m) return
      const people = m.reactions?.[emoji] ?? []
      const next = people.includes(userId) ? people.filter((p) => p !== userId) : [...people, userId]
      const reactions = { ...m.reactions, [emoji]: next }
      if (next.length === 0) delete reactions[emoji]
      m.reactions = reactions
    },
  },
})

export const {
  setMessagesOpen,
  setChatMemory,
  togglePinned,
  setTeamChannels,
  ensureConversation,
  setActiveConversation,
  setJumpTo,
  viewConversation,
  setChannelId,
  setHistory,
  receiveMessage,
  updateMessage,
  removeMessage,
  toggleReaction,
} = messagesSlice.actions

export default messagesSlice.reducer
