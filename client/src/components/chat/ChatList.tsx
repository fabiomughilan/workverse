import React, { ReactNode, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import NewChatIcon from '@mui/icons-material/EditOutlined'
import SearchIcon from '@mui/icons-material/Search'
import TagIcon from '@mui/icons-material/Tag'

import phaserGame from '../../PhaserGame'
import Bootstrap from '../../scenes/Bootstrap'
import { useAppDispatch, useAppSelector } from '../../hooks'
import { setFocused } from '../../stores/ChatStore'
import { ChannelEntry, Conversation, ensureConversation, readChannelList, STARTER_CHANNELS, setActiveConversation, setJumpTo } from '../../stores/MessagesStore'
import { Contact, directMessageInfo, readContacts, rememberContact } from '../../utils/directMessages'
import { formatClock } from '../../utils/status'
import { statusOf, useTeamPeople } from '../../utils/teamPeople'
import Person from './Person'

const MAX_FOUND = 20

const Frame = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--c-text);
  background: var(--c-list);

  .top {
    flex: none;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 18px 12px 10px 20px;
  }

  h1 {
    flex: 1;
    margin: 0;
    font-size: 28px;
    font-weight: 800;
    letter-spacing: -0.05em;
    line-height: 1.1;
  }

  .search,
  .add {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin: 0 12px 8px;
    padding: 0 6px 0 12px;
    border: 2px solid var(--c-field);
    border-radius: 8px;
    background: var(--c-surface);
  }

  .add {
    margin: 4px 0 8px;
  }

  .search:focus-within,
  .add:focus-within {
    border-color: var(--c-accent);
    outline: 3px solid var(--c-ring);
  }

  .filters {
    flex: none;
    display: flex;
    gap: 8px;
    padding: 0 12px 4px;
  }

  .filters button {
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid var(--c-line);
    border-radius: 8px;
    background: none;
    color: var(--c-text);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }

  .filters button[aria-pressed='true'] {
    background: var(--c-row);
    border-color: var(--c-field);
    font-weight: 600;
  }

  .rows {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 12px 16px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .none {
    margin: 8px 8px 12px;
    font-size: 15px;
    color: var(--c-soft);
  }

  .problem {
    margin: 0 0 8px;
    font-size: 14px;
  }
`

const Title = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  margin-top: 6px;
  padding-left: 8px;

  h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--c-soft);
  }
`

const RowButton = styled.button`
  --dot-edge: var(--c-list);
  width: 100%;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0 12px;
  min-height: 58px;
  padding: 7px 10px 7px 8px;
  border: none;
  border-radius: 10px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--c-hover);
  }

  &[aria-current] {
    --dot-edge: var(--c-row);
    background: var(--c-row);
    box-shadow: var(--c-row-shadow);
  }

  && {
    outline-offset: -3px;
  }

  .tag {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: var(--c-hover);
  }

  .name,
  .last {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: 16px;
    line-height: 1.35;
  }

  .last,
  .time {
    font-size: 14px;
    line-height: 1.4;
    color: var(--c-soft);
  }

  .side {
    display: grid;
    justify-items: end;
    align-content: start;
    gap: 2px;
    min-height: 42px;
  }

  .count {
    min-width: 22px;
    height: 20px;
    padding: 0 6px;
    border-radius: 10px;
    background: var(--c-accent);
    color: #fff;
    font-size: 13px;
    font-weight: 650;
    line-height: 20px;
    text-align: center;
  }

  &.unread .name {
    font-weight: 700;
  }

  &.unread .last {
    font-weight: 600;
    color: var(--c-text);
  }
`

function whenLabel(ms: number) {
  const at = new Date(ms)
  const now = new Date()
  if (at.toDateString() === now.toDateString()) return formatClock(ms)
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (ms >= midnight - 86400000) return 'Yesterday'
  if (ms >= midnight - 6 * 86400000) return at.toLocaleDateString([], { weekday: 'short' })
  return at.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

interface Entry {
  key: string
  kind: 'room' | 'dm'
  title: string
  conversation?: Conversation
  open: () => void
}

export default function ChatList({ onClose }: { onClose?: () => void }) {
  const dispatch = useAppDispatch()
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const teamId = useAppSelector((state) => state.account.currentTeam?.id ?? '')
  const activeKey = useAppSelector((state) => state.messages.activeKey)
  const conversations = useAppSelector((state) => state.messages.conversations)
  const pinned = useAppSelector((state) => state.messages.memory.pinned)
  const saved = useAppSelector((state) => state.messages.channels[teamId])
  const { people, knowsOffice } = useTeamPeople(teamId)

  const [query, setQuery] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  // Shows everyone on the team, to start a chat.
  const [choosing, setChoosing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [newChannel, setNewChannel] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network
  const typing = { onFocus: () => dispatch(setFocused(true)), onBlur: () => dispatch(setFocused(false)) }

  const openChannel = (c: ChannelEntry) => {
    const info = network().channelInfo(teamId, c)
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    network().openConversation(info)
  }
  const openDirect = (contact: Contact) => {
    const info = directMessageInfo(contact)
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    network().openConversation(info)
    rememberContact(contact)
    setChoosing(false)
    setQuery('')
  }

  const channels: Entry[] = (saved ?? [...STARTER_CHANNELS, ...readChannelList(teamId)]).map((c) => {
    const { key } = network().channelInfo(teamId, c)
    return { key, kind: 'room', title: c.title, conversation: conversations[key], open: () => openChannel(c) }
  })

  const teammates = people.filter((p) => p.userId !== myUserId)
  const contacts = new Map(readContacts().map((c) => [c.userId, c.name]))
  for (const c of Object.values(conversations)) {
    if (c.kind === 'dm' && (c.messages.length > 0 || c.key === activeKey)) contacts.set(c.key.slice('dm:'.length), c.title)
  }
  contacts.delete(myUserId)
  const lastAt = (e: Entry) => e.conversation?.messages[e.conversation.messages.length - 1]?.createdAt ?? 0
  const directs: Entry[] = [...contacts]
    .map(([userId, name]): Entry => {
      const title = people.find((p) => p.userId === userId)?.name ?? name
      const key = `dm:${userId}`
      return { key, kind: 'dm', title, conversation: conversations[key], open: () => openDirect({ userId, name: title }) }
    })
    .sort((a, b) => lastAt(b) - lastAt(a) || a.title.localeCompare(b.title))

  const row = (e: Entry) => {
    const messages = e.conversation?.messages ?? []
    const last = messages[messages.length - 1]
    const unread = e.conversation?.unread ?? 0
    const from = !last ? '' : last.senderId === myUserId ? 'You: ' : e.kind === 'room' ? `${last.name.split(' ')[0]}: ` : ''
    const person = e.kind === 'dm' ? people.find((p) => `dm:${p.userId}` === e.key) : undefined
    return (
      <li key={e.key}>
        <RowButton type="button" className={unread > 0 ? 'unread' : undefined} aria-current={e.key === activeKey ? 'true' : undefined} onClick={e.open}>
          {e.kind === 'dm' ? <Person name={e.title} person={person} size={40} /> : <span className="tag"><TagIcon fontSize="small" /></span>}
          <span style={{ minWidth: 0 }}>
            <span className="name">{e.title}</span>
            <span className="last">{last ? from + last.text : 'No messages yet'}</span>
          </span>
          <span className="side">
            <span className="time">{last ? whenLabel(last.createdAt) : ''}</span>
            {unread > 0 && (
              <span className="count" aria-label={`${unread} unread`}>
                {(e.conversation?.mentions ?? 0) > 0 && e.kind === 'room' ? '@ ' : ''}{unread > 99 ? '99+' : unread}
              </span>
            )}
          </span>
        </RowButton>
      </li>
    )
  }

  const personRow = (p: (typeof people)[number]) => (
    <li key={p.userId}>
      <RowButton type="button" onClick={() => openDirect({ userId: p.userId, name: p.name })}>
        <Person name={p.name} person={p} size={40} />
        <span style={{ minWidth: 0 }}>
          <span className="name">{p.name}</span>
          <span className="last">{[p.jobTitle, statusOf(p)?.label ?? (knowsOffice ? 'Not in the office' : '')].filter(Boolean).join(', ')}</span>
        </span>
      </RowButton>
    </li>
  )

  const addChannel = async () => {
    if (!newChannel.trim() || saving) return
    setSaving(true)
    setProblem('')
    try {
      openChannel(await network().createChannel(teamId, newChannel))
      setNewChannel('')
      setAdding(false)
    } catch (e) {
      console.warn('Failed to add a channel', e)
      setProblem('Channel not added. Use letters or numbers in the name, then try again.')
    }
    setSaving(false)
  }

  const section = (title: string, rows: ReactNode[], action?: ReactNode, under?: ReactNode) => (
    <section aria-label={title}>
      <Title>
        <h2>{title}</h2>
        {action}
      </Title>
      {under}
      <ul>{rows}</ul>
    </section>
  )

  const wanted = query.trim().toLowerCase()
  const shown = (e: Entry) => !unreadOnly || (e.conversation?.unread ?? 0) > 0
  const isPinned = (e: Entry) => pinned.includes(e.key)
  let content: ReactNode

  if (choosing) {
    const match = teammates.filter((p) => p.name.toLowerCase().includes(wanted))
    content = (
      <>
        {section('Everyone on your team', match.map(personRow))}
        {match.length === 0 && <p className="none">{teammates.length === 0 ? 'Nobody else has joined your team yet.' : `No one called “${query.trim()}”.`}</p>}
      </>
    )
  } else if (wanted) {
    const chats = [...channels, ...directs].filter((e) => e.title.toLowerCase().includes(wanted))
    const others = teammates.filter((p) => p.name.toLowerCase().includes(wanted) && !directs.some((d) => d.key === `dm:${p.userId}`))
    const said = [...channels, ...directs]
      .flatMap((e) => (e.conversation?.messages ?? []).filter((m) => m.text.toLowerCase().includes(wanted)).map((m) => ({ e, m })))
      .sort((a, b) => b.m.createdAt - a.m.createdAt)
      .slice(0, MAX_FOUND)
    content = (
      <>
        {chats.length > 0 && section('Chats', chats.map(row))}
        {others.length > 0 && section('People', others.map(personRow))}
        {said.length > 0 && section('Messages', said.map(({ e, m }) => (
          <li key={m.id}>
            <RowButton type="button" onClick={() => { e.open(); dispatch(setJumpTo(m.id)) }}>
              {e.kind === 'dm' ? <Person name={e.title} person={people.find((p) => `dm:${p.userId}` === e.key)} size={40} /> : <span className="tag"><TagIcon fontSize="small" /></span>}
              <span style={{ minWidth: 0 }}>
                <span className="name">{m.senderId === myUserId ? 'You' : m.name} in {e.title}</span>
                <span className="last">{m.text}</span>
              </span>
              <span className="side"><span className="time">{whenLabel(m.createdAt)}</span></span>
            </RowButton>
          </li>
        )))}
        {chats.length + others.length + said.length === 0 && <p className="none">Nothing found for “{query.trim()}”.</p>}
      </>
    )
  } else {
    const top = [...channels, ...directs].filter((e) => isPinned(e) && shown(e))
    const rooms = channels.filter((e) => !isPinned(e) && shown(e))
    const direct = directs.filter((e) => !isPinned(e) && shown(e))
    content = (
      <>
        {unreadOnly && top.length + rooms.length + direct.length === 0 && <p className="none">You’re all caught up.</p>}
        {top.length > 0 && section('Pinned', top.map(row))}
        {(!unreadOnly || rooms.length > 0) && section(
          'Channels',
          rooms.map(row),
          <Tooltip title={adding ? 'Cancel' : 'Add a channel'}>
            <IconButton color="inherit" aria-label={adding ? 'Cancel new channel' : 'Add a channel'} onClick={() => { setAdding(!adding); setProblem('') }} sx={{ width: 40, height: 40 }}>
              {adding ? <CloseIcon fontSize="small" /> : <AddIcon fontSize="small" />}
            </IconButton>
          </Tooltip>,
          adding && (
            <>
              <div className="add">
                <InputBase
                  autoFocus
                  fullWidth
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addChannel()
                    if (e.key === 'Escape') { e.stopPropagation(); setAdding(false) }
                  }}
                  {...typing}
                  placeholder="Channel name"
                  inputProps={{ 'aria-label': 'Channel name', maxLength: 40 }}
                  sx={{ fontSize: 16, color: 'inherit' }}
                />
                <Button onClick={addChannel} disabled={!newChannel.trim() || saving} sx={{ minHeight: 40, color: 'var(--c-link)' }}>Add</Button>
              </div>
              {problem && <p className="problem" role="alert">{problem}</p>}
            </>
          )
        )}
        {(!unreadOnly || direct.length > 0) && section('Direct messages', direct.map(row))}
        {!unreadOnly && directs.length === 0 && (
          <p className="none">
            None yet.{' '}
            {teammates.length > 0 && <Button onClick={() => setChoosing(true)} sx={{ px: 0, minHeight: 40, color: 'var(--c-link)', verticalAlign: 'baseline' }}>Message a teammate</Button>}
          </p>
        )}
      </>
    )
  }

  return (
    <Frame>
      <div className="top">
        <h1>{choosing ? 'New chat' : 'Chat'}</h1>
        <Tooltip title={choosing ? 'Cancel' : 'New chat'}>
          <IconButton color="inherit" aria-label={choosing ? 'Cancel new chat' : 'New chat'} onClick={() => { setChoosing(!choosing); setQuery('') }} sx={{ width: 44, height: 44 }}>
            {choosing ? <CloseIcon fontSize="small" /> : <NewChatIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
        {onClose && !choosing && (
          <Tooltip title="Close messages">
            <IconButton color="inherit" aria-label="Close messages" onClick={onClose} sx={{ width: 44, height: 44 }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </div>
      <div className="search">
        <SearchIcon fontSize="small" />
        <InputBase
          fullWidth
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.stopPropagation(); setQuery('') } }}
          {...typing}
          placeholder={choosing ? 'Find a teammate' : 'Search chats and people'}
          inputProps={{ 'aria-label': choosing ? 'Find a teammate' : 'Search chats and people' }}
          sx={{ fontSize: 16, color: 'inherit' }}
        />
        {query && (
          <IconButton size="small" color="inherit" aria-label="Clear search" onClick={() => setQuery('')}>
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </div>
      {!choosing && !wanted && (
        <div className="filters">
          <button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>All</button>
          <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Unread</button>
        </div>
      )}
      <div className="rows">{content}</div>
    </Frame>
  )
}
