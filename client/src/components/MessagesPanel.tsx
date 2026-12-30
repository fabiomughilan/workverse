import React, { useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import CloseIcon from '@mui/icons-material/Close'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import SendIcon from '@mui/icons-material/Send'
import TagIcon from '@mui/icons-material/Tag'
import AddIcon from '@mui/icons-material/Add'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import Network from '../services/Network'
import { useAppSelector, useAppDispatch } from '../hooks'
import { setFocused } from '../stores/ChatStore'
import {
  setMessagesOpen, setActiveConversation, ensureConversation, ChatItem,
  STARTER_CHANNELS, ChannelEntry, channelsStorageKey, readChannelList, roomKey, roomTarget,
} from '../stores/MessagesStore'
import { Face, PHONE, ws } from '../theme/workspace'
import { Contact, directMessageInfo, readContacts, rememberContact } from '../utils/directMessages'
import { formatClock } from '../utils/status'
import { sanitizeId, getAvatarString, getColorByString } from '../util'

function slugify(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
}

// ─── Styled ────────────────────────────────────────────────────────────────

const Panel = styled.div`
  --mp-text: #fafafa;
  --mp-muted: #a3a3a3;
  --mp-strong: #f5f5f5;
  --mp-border: #262626;
  --mp-header: rgba(20, 20, 20, 0.85);
  --mp-field: #1a1a1a;
  --mp-panel: #141414;
  --mp-hover: #1f1f1f;
  --mp-accent: #2563eb;
  --mp-highlight: rgba(255, 255, 255, 0.05);
  position: fixed;
  top: 16px;
  left: 16px;
  bottom: 16px;
  width: 340px;
  max-width: calc(100vw - 32px);
  /* Leaves the control bar free where the two would meet. */
  @media (max-width: 1440px) {
    bottom: 92px;
  }
  display: flex;
  flex-direction: column;
  background: var(--mp-panel);
  border: 1px solid var(--mp-border);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px -12px rgba(0, 0, 0, 0.07);
  color: var(--mp-text);
  font-family: Arial, sans-serif;
  overflow: hidden;
  z-index: 320;
`

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--mp-border);
  background: var(--mp-header);

  .title {
    flex: 1;
    font-size: 15px;
    font-weight: 600;
    color: var(--mp-strong);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .subtitle {
    font-size: 11px;
    color: var(--mp-muted);
  }
`

const Body = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-thumb { background: #333333; border-radius: 4px; }
`

const SectionTitle = styled.div`
  padding: 12px 8px 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: var(--mp-muted);
`

const ListButton = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--mp-text);
  font-size: 14px;
  text-align: left;
  cursor: pointer;

  &:hover { background: var(--mp-hover); }
  &:focus-visible { outline: 2px solid var(--mp-accent); outline-offset: -2px; }

  .label {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`

const Avatar = styled.span<{ $color: string }>`
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  border-radius: 50%;
  background: ${(p) => p.$color};
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
`

const Unread = styled.span<{ $mention?: boolean }>`
  min-width: 20px;
  padding: 0 6px;
  height: 20px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  line-height: 20px;
  text-align: center;
  color: #fff;
  background: ${(p) => (p.$mention ? '#d9534f' : 'var(--mp-accent)')};
`

const AddRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 4px 8px;
  padding: 4px 8px;
  border: 1px dashed var(--mp-border);
  border-radius: 8px;
  color: var(--mp-strong);
  font-size: 13px;

  input {
    flex: 1;
    color: var(--mp-text);
  }
`

const Empty = styled.div`
  padding: 12px 10px;
  font-size: 13px;
  color: var(--mp-muted);
  line-height: 1.4;
`

const MessageRow = styled.div<{ $highlight?: boolean }>`
  display: flex;
  gap: 8px;
  padding: 6px 8px;
  margin: 2px 0;
  border-radius: 8px;
  background: ${(p) => (p.$highlight ? 'var(--mp-highlight)' : 'transparent')};

  .body {
    min-width: 0;
    flex: 1;
  }

  .meta {
    font-size: 12px;
    color: var(--mp-muted);
    margin-bottom: 2px;
  }

  .author {
    color: var(--mp-strong);
    font-weight: 600;
    margin-right: 6px;
  }

  .text {
    font-size: 14px;
    line-height: 1.4;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`

const Composer = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-top: 1px solid var(--mp-border);
  background: var(--mp-header);

  .input {
    flex: 1;
    padding: 6px 10px;
    border-radius: 10px;
    background: var(--mp-field);
    border: 1px solid var(--mp-border);
    color: var(--mp-text);
    font-size: 14px;
  }

  .input:focus-within {
    border-color: var(--mp-accent);
  }
`

// In the workspace: fills its column, and is light and a little larger than the panel in the game.
const EmbeddedPanel = styled.div`
  --mp-text: ${ws.ink};
  --mp-muted: ${ws.inkSoft};
  --mp-strong: ${ws.ink};
  --mp-border: ${ws.line};
  --mp-header: ${ws.paper};
  --mp-field: ${ws.paper};
  --mp-hover: rgb(18 38 43 / 0.06);
  --mp-accent: ${ws.blue};
  --mp-highlight: #fff3cc;
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  color: var(--mp-text);

  h1 {
    margin: 0;
    padding: 24px 24px 4px;
    font-size: 28px;
    font-weight: 800;
    letter-spacing: -0.05em;
    line-height: 1.1;
  }

  ${Body} {
    padding: 8px 14px;
  }

  ${SectionTitle} {
    padding: 16px 10px 6px;
    font-size: 14px;
    letter-spacing: 0;
    text-transform: none;
  }

  ${ListButton} {
    min-height: 44px;
    font-size: 16px;
  }

  ${ListButton}[aria-current] {
    background: ${ws.night};
    color: ${ws.cream};
    font-weight: 600;
  }

  ${ListButton}:focus-visible {
    outline-width: 3px;
  }

  ${Unread} {
    font-size: 13px;
  }

  ${AddRow} {
    min-height: 44px;
    margin: 6px 0;
    border: 2px dashed #a9bfae;
  }

  ${Empty} {
    font-size: 15px;
  }

  ${MessageRow} {
    gap: 12px;
    padding: 10px;
  }

  ${MessageRow} .meta {
    font-size: 14px;
  }

  ${MessageRow} .author {
    font-size: 16px;
    font-weight: 650;
  }

  ${MessageRow} .text {
    font-size: 16px;
    line-height: 1.45;
  }

  ${Composer} {
    padding: 12px 24px 16px;
  }

  ${Composer} .input {
    min-height: 48px;
    border: 2px solid ${ws.field};
    border-radius: 8px;
  }

  ${Composer} .input:focus-within {
    border-color: ${ws.blue};
    outline: 3px solid rgb(63 81 214 / 0.3);
  }

  @media ${PHONE} {
    h1 {
      padding: 22px 16px 0;
      font-size: 38px;
    }

    ${Composer} {
      padding: 8px 12px;
    }
  }
`

// Stored by an earlier build before a name had arrived. It is never a real name.
const LEGACY_PLACEHOLDER_NAME = 'Teammate'

function isRealName(name: string | undefined): name is string {
  return !!name && name !== LEGACY_PLACEHOLDER_NAME
}

// ─── Component ─────────────────────────────────────────────────────────────

function network(): Network {
  return (phaserGame.scene.keys.bootstrap as Bootstrap).network
}

// In the shell, the channel list and the conversation sit in separate columns: pane picks one.
export default function MessagesPanel({ embedded = false, pane }: { embedded?: boolean; pane?: 'list' | 'conversation' }) {
  const dispatch = useAppDispatch()
  const open = useAppSelector((state) => state.messages.open)
  const activeKey = useAppSelector((state) => state.messages.activeKey)
  const conversations = useAppSelector((state) => state.messages.conversations)
  const loggedIn = useAppSelector((state) => state.user.loggedIn)
  const lobbyJoined = useAppSelector((state) => state.room.lobbyJoined)
  // Chat works from the lobby shell as well as inside the game.
  const online = embedded ? lobbyJoined : loggedIn
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const myName = useAppSelector((state) => state.user.savedProfile?.name ?? '')
  const playerUserIdMap = useAppSelector((state) => state.user.playerUserIdMap)
  const playerNameMap = useAppSelector((state) => state.user.playerNameMap)
  const teamId = useAppSelector((state) => state.account.currentTeam?.id ?? '')

  const [channels, setChannels] = useState<ChannelEntry[]>(() => readChannelList(teamId))
  const [contacts, setContacts] = useState<Contact[]>(readContacts)
  const [draft, setDraft] = useState('')
  const [newChannel, setNewChannel] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const Container = embedded ? EmbeddedPanel : Panel

  const allChannels = useMemo(() => {
    const seen = new Set<string>()
    return [...STARTER_CHANNELS, ...channels].filter((c) => {
      if (seen.has(c.slug)) return false
      seen.add(c.slug)
      return true
    })
  }, [channels])

  // People in the office who have set a name, plus anyone you have messaged before.
  const people = useMemo(() => {
    const byUser = new Map<string, Contact>()
    for (const [sid, userId] of Object.entries(playerUserIdMap)) {
      const name = playerNameMap.get(sanitizeId(sid))
      if (!userId || userId === myUserId || !isRealName(name)) continue
      byUser.set(userId, { userId, name })
    }
    for (const c of contacts) {
      if (c.userId === myUserId || byUser.has(c.userId) || !isRealName(c.name)) continue
      byUser.set(c.userId, c)
    }
    return [...byUser.values()]
  }, [playerUserIdMap, playerNameMap, contacts, myUserId])

  const activeConv = activeKey ? conversations[activeKey] : undefined

  // A direct message shows the person's current name, not the name it was opened with.
  const liveNameFor = (userId: string) => {
    for (const [sid, uid] of Object.entries(playerUserIdMap)) {
      if (uid === userId) return playerNameMap.get(sanitizeId(sid))
    }
    return undefined
  }
  const activeTitle = !activeConv
    ? ''
    : activeConv.kind === 'dm'
      ? liveNameFor(activeConv.key.slice('dm:'.length)) ?? (isRealName(activeConv.title) ? activeConv.title : 'Direct message')
      : activeConv.title

  useEffect(() => {
    if (!activeConv) return
    messagesEndRef.current?.scrollIntoView({ block: 'end' })
  }, [activeKey, activeConv?.messages.length])

  // Join DM channels with people in the office so their messages arrive in realtime.
  useEffect(() => {
    if (!online || people.length === 0) return
    network().joinDirectMessages(people)
  }, [online, people])

  // Each team keeps its own custom channels.
  useEffect(() => {
    setChannels(readChannelList(teamId))
  }, [teamId])

  if (!online || (!embedded && !open)) return null

  const showList = embedded ? pane !== 'conversation' : !activeConv
  const showConversation = embedded ? pane === 'conversation' && !!activeConv : !!activeConv

  const openChannel = (entry: ChannelEntry) => {
    const info = { key: roomKey(teamId, entry.slug), kind: 'room' as const, title: entry.title, target: roomTarget(teamId, entry.slug) }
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
    setContacts(readContacts())
  }

  const addChannel = () => {
    const slug = slugify(newChannel)
    setNewChannel('')
    if (!slug) return
    const entry = { slug, title: newChannel.trim() || slug }
    if (!allChannels.some((c) => c.slug === slug)) {
      const next = [...channels, entry]
      setChannels(next)
      localStorage.setItem(channelsStorageKey(teamId), JSON.stringify(next))
    }
    openChannel(entry)
  }

  const send = () => {
    if (!activeKey || !draft.trim()) return
    network().sendChatMessage(activeKey, draft)
    setDraft('')
  }

  const close = () => {
    dispatch(setMessagesOpen(false))
    dispatch(setFocused(false))
  }

  const back = () => {
    dispatch(setActiveConversation(null))
  }

  const unreadFor = (key: string) => conversations[key]?.unread ?? 0
  const mentionsFor = (key: string) => conversations[key]?.mentions ?? 0

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (activeKey) back()
      else close()
    }
  }

  return (
    <Container role={embedded ? 'region' : 'dialog'} aria-label="Messages" onKeyDown={onKeyDown}>
      {!embedded && (
      <Header>
        {activeConv && (
          <Tooltip title="Back to conversations">
            <IconButton size="small" onClick={back} aria-label="Back to conversations" sx={{ color: 'var(--mp-strong)' }}>
              <ArrowBackIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <div className="title">
          {activeConv ? (activeConv.kind === 'room' ? `# ${activeTitle}` : activeTitle) : 'Messages'}
          {!activeConv && <div className="subtitle">Channels and direct messages</div>}
        </div>
        <Tooltip title="Close messages">
          <IconButton size="small" onClick={close} aria-label="Close messages" sx={{ color: 'var(--mp-strong)' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Header>
      )}

      {showList && embedded && <h1>Chat</h1>}
      {showList && (
        <Body>
          <SectionTitle>Channels</SectionTitle>
          {allChannels.map((c) => {
            const key = roomKey(teamId, c.slug)
            const unread = unreadFor(key)
            return (
              <ListButton key={key} aria-current={embedded && key === activeKey ? 'true' : undefined} onClick={() => openChannel(c)}>
                <TagIcon fontSize="small" />
                <span className="label">{c.title}</span>
                {unread > 0 && <Unread $mention={mentionsFor(key) > 0}>{unread > 99 ? '99+' : unread}</Unread>}
              </ListButton>
            )
          })}
          <AddRow>
            <AddIcon fontSize="small" />
            <InputBase
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addChannel() }}
              onFocus={() => dispatch(setFocused(true))}
              onBlur={() => dispatch(setFocused(false))}
              placeholder="New channel name"
              inputProps={{ 'aria-label': 'New channel name' }}
              sx={{ fontSize: embedded ? 15 : 13, color: 'var(--mp-text)' }}
            />
          </AddRow>

          <SectionTitle>Direct messages</SectionTitle>
          {people.length === 0 && (
            <Empty>
              {embedded
                ? 'None yet. Message someone from Home or Team and they stay here.'
                : 'No one else is in the office right now. People you message will stay here.'}
            </Empty>
          )}
          {people.map((p) => {
            const key = `dm:${p.userId}`
            const unread = unreadFor(key)
            return (
              <ListButton key={key} aria-current={embedded && key === activeKey ? 'true' : undefined} onClick={() => openDirect(p)}>
                {embedded ? <Face name={p.name} size={28} /> : <Avatar $color={getColorByString(p.name)}>{getAvatarString(p.name)}</Avatar>}
                <span className="label">{p.name}</span>
                {unread > 0 && <Unread $mention={mentionsFor(key) > 0}>{unread > 99 ? '99+' : unread}</Unread>}
              </ListButton>
            )
          })}
        </Body>
      )}

      {showConversation && activeConv && (
        <>
          <Body>
            {activeConv.messages.length === 0 && (
              <Empty>
                {activeConv.loaded ? 'No messages yet. Say hello!' : 'Loading messages…'}
              </Empty>
            )}
            {activeConv.messages.map((m: ChatItem) => (
              <MessageRow
                key={m.id}
                $highlight={!!myName && m.text.toLowerCase().includes(`@${myName.toLowerCase()}`)}
              >
                {embedded ? <Face name={m.name} /> : <Avatar $color={getColorByString(m.name)}>{getAvatarString(m.name)}</Avatar>}
                <div className="body">
                  <div className="meta">
                    <span className="author">{m.senderId === myUserId ? 'You' : m.name}</span>
                    {formatClock(m.createdAt)}
                  </div>
                  <div className="text">{m.text}</div>
                </div>
              </MessageRow>
            ))}
            <div ref={messagesEndRef} />
          </Body>
          <Composer>
            <div className="input">
              <InputBase
                fullWidth
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                onFocus={() => dispatch(setFocused(true))}
                onBlur={() => dispatch(setFocused(false))}
                placeholder={activeConv.kind === 'room' ? `Message #${activeTitle}` : `Message ${activeTitle}`}
                inputProps={{ 'aria-label': `Message ${activeTitle}`, maxLength: 1000 }}
                sx={{ fontSize: embedded ? 16 : 14, color: 'var(--mp-text)' }}
              />
            </div>
            <Tooltip title="Send">
              <span>
                <IconButton size={embedded ? 'large' : 'small'} onClick={send} disabled={!draft.trim()} aria-label="Send message" sx={{ color: 'var(--mp-strong)' }}>
                  <SendIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Composer>
        </>
      )}
    </Container>
  )
}
