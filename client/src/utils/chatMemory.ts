import store from '../stores'
import type { ChatMemory } from '../stores/MessagesStore'

// What you have read and pinned, kept in this browser for each person who signs in.
const key = (userId: string) => `workverse_chat:${userId}`

export function readChatMemory(userId: string): ChatMemory {
  try {
    const saved = JSON.parse(localStorage.getItem(key(userId)) ?? 'null') as Partial<ChatMemory> | null
    if (saved?.since) return { since: saved.since, readAt: saved.readAt ?? {}, pinned: saved.pinned ?? [] }
  } catch {
    // Unreadable: start again.
  }
  // The first time, everything already there counts as read.
  return { since: Date.now(), readAt: {}, pinned: [] }
}

let keptFor = ''

// Saves it again whenever it changes.
export function keepChatMemory(userId: string) {
  if (keptFor === userId) return
  keptFor = userId
  let last: ChatMemory | undefined
  const save = () => {
    const { memory } = store.getState().messages
    if (memory === last || keptFor !== userId) return
    last = memory
    localStorage.setItem(key(userId), JSON.stringify(memory))
  }
  save()
  store.subscribe(save)
}
