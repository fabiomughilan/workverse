import type { Conversation } from '../stores/MessagesStore'

// People you have messaged from this browser, so their conversations stay in the list.
const CONTACTS_STORAGE_KEY = 'workverse_dm_contacts'

export interface Contact {
  userId: string
  name: string
}

export function readContacts(): Contact[] {
  try {
    const raw = localStorage.getItem(CONTACTS_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Contact[]) : []
  } catch {
    return []
  }
}

export function rememberContact({ userId, name }: Contact) {
  const contacts = readContacts()
  if (contacts.some((c) => c.userId === userId)) return
  localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify([...contacts, { userId, name }]))
}

export function directMessageInfo({ userId, name }: Contact) {
  return { key: `dm:${userId}`, kind: 'dm' as const, title: name, target: userId }
}

// This team's channels and all direct messages. Channels of a team you switched away from are left out.
export function conversationsOfTeam(conversations: Record<string, Conversation>, teamId: string) {
  return Object.values(conversations).filter((c) => c.kind === 'dm' || c.key.startsWith(`room:${teamId}:`))
}
