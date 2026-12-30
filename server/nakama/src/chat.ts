/// <reference path="./nakama-runtime.d.ts" />

import { SYSTEM_USER, requireMember } from './teams'

// Chat itself is Nakama's realtime chat, which lets people edit and delete only their own messages.
// This file adds what it lacks: reactions to other people's messages, and a channel list per team.

const CHANNEL_COLLECTION = 'team_channels'
const MAX_CHANNELS = 50
const MAX_TITLE = 40
// These always exist (client/src/stores/MessagesStore.ts), so they are not stored.
const STARTER_SLUGS = ['general', 'standup', 'random']

const MAX_EMOJI_LENGTH = 16
const MAX_REACTIONS = 12

const ROOM = 2
const DIRECT = 4
const TEAM_ROOM = /^workverse-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

interface ChannelEntry {
  slug: string
  title: string
}

interface MessageRow {
  sender_id: string
  username: string
  content: string
  stream_mode: number
  stream_subject: string
  stream_descriptor: string
  stream_label: string
}

function parse<T>(payload: string | undefined): T {
  if (!payload) throw new Error('Missing payload')
  return JSON.parse(payload) as T
}

// Returns the message's channel ID, or throws when this person cannot read that conversation.
function channelFor(nk: nkruntime.Nakama, row: MessageRow, userId: string): string {
  const mode = Number(row.stream_mode)
  if (mode === ROOM) {
    const team = TEAM_ROOM.exec(row.stream_label)
    if (team) {
      requireMember(nk, team[1], userId)
      return `${ROOM}...${row.stream_label}`
    }
  } else if (mode === DIRECT && (row.stream_subject === userId || row.stream_descriptor === userId)) {
    return `${DIRECT}.${row.stream_subject}.${row.stream_descriptor}.`
  }
  throw new Error('You are not in this conversation')
}

// Adds this person's reaction to a message, or takes it away when it is already there.
export const rpcReactToMessage: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { messageId, emoji } = parse<{ messageId?: string; emoji?: string }>(payload)
  if (!messageId || !UUID.test(messageId)) throw new Error('Choose a message')
  // An emoji has no letters, digits, spaces or markup.
  if (!emoji || emoji.length > MAX_EMOJI_LENGTH || /[\s\x00-\x7f]/.test(emoji)) throw new Error('Choose an emoji')

  const rows = nk.sqlQuery(
    `SELECT sender_id::TEXT, username, content::TEXT, stream_mode, stream_subject::TEXT, stream_descriptor::TEXT, stream_label
     FROM message WHERE id = $1::UUID`,
    [messageId]
  ) as unknown as MessageRow[]
  if (rows.length === 0) throw new Error('This message was deleted')
  const row = rows[0]
  const channelId = channelFor(nk, row, ctx.userId)

  const content = JSON.parse(row.content) as { reactions?: Record<string, string[]> }
  const reactions = { ...(content.reactions ?? {}) }
  const people = reactions[emoji] ?? []
  if (people.includes(ctx.userId)) {
    const rest = people.filter((id) => id !== ctx.userId)
    if (rest.length > 0) reactions[emoji] = rest
    else delete reactions[emoji]
  } else {
    if (!reactions[emoji] && Object.keys(reactions).length >= MAX_REACTIONS) throw new Error('This message has enough different reactions')
    reactions[emoji] = [...people, ctx.userId]
  }
  nk.channelMessageUpdate(channelId, messageId, { ...content, reactions }, row.sender_id, row.username, true)
  return JSON.stringify({ reactions })
}

function readChannels(nk: nkruntime.Nakama, teamId: string): { channels: ChannelEntry[]; version: string } {
  const found = nk.storageRead([{ collection: CHANNEL_COLLECTION, key: teamId, userId: SYSTEM_USER }])
  if (!found || found.length === 0) return { channels: [], version: '*' }
  return { channels: (found[0].value as { channels: ChannelEntry[] }).channels, version: found[0].version }
}

export const rpcListChannels: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId } = parse<{ teamId?: string }>(payload)
  requireMember(nk, teamId ?? '', ctx.userId)
  return JSON.stringify(readChannels(nk, teamId!).channels)
}

// Any member can add a channel. Adding one that exists returns it.
export const rpcCreateChannel: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const data = parse<{ teamId?: string; title?: string }>(payload)
  const teamId = data.teamId ?? ''
  requireMember(nk, teamId, ctx.userId)
  const title = String(data.title ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_TITLE)
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (!slug) throw new Error('Use letters or numbers in the channel name')
  if (STARTER_SLUGS.includes(slug)) return JSON.stringify({ slug, title: title.charAt(0).toUpperCase() + title.slice(1).toLowerCase() })

  const { channels, version } = readChannels(nk, teamId)
  const existing = channels.find((c) => c.slug === slug)
  if (existing) return JSON.stringify(existing)
  if (channels.length >= MAX_CHANNELS) throw new Error(`A team can have ${MAX_CHANNELS} channels`)
  const entry = { slug, title }
  // The version makes the write fail if someone else added a channel in the meantime.
  nk.storageWrite([{
    collection: CHANNEL_COLLECTION,
    key: teamId,
    userId: SYSTEM_USER,
    value: { channels: [...channels, entry] },
    version,
    permissionRead: 0,
    permissionWrite: 0,
  }])
  return JSON.stringify(entry)
}
