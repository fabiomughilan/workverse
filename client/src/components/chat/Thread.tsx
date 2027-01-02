import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import {
  BackIcon,
  CallIcon,
  ChannelIcon,
  CloseIcon,
  DeleteIcon,
  EditIcon,
  PinIcon,
  ReactIcon,
  ReplyIcon,
  ToBottomIcon,
} from '../../icons'

import phaserGame from '../../PhaserGame'
import Bootstrap from '../../scenes/Bootstrap'
import { PlayerStatus } from '../../../../types/PlayerStatus'
import { useAppDispatch, useAppSelector } from '../../hooks'
import { ChatItem, Conversation, setJumpTo, togglePinned, viewConversation } from '../../stores/MessagesStore'
import { QUICK_REACTIONS } from '../../utils/emoji'
import { plainText } from '../../utils/formatting'
import { clearAlert } from '../../utils/notify'
import { formatClock } from '../../utils/status'
import { statusOf, useTeamPeople } from '../../utils/teamPeople'
import Composer from './Composer'
import EmojiPicker from './EmojiPicker'
import MessageText, { isOnlyEmoji } from './MessageText'
import Person from './Person'
import { formatted } from './skin'

// Messages from one person this close together share a name and a face.
const GROUP_WITHIN = 5 * 60000
// Counts as being at the bottom, so new messages keep scrolling into view.
const NEAR_BOTTOM = 80

const Frame = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--c-text);
  background: var(--c-thread);

  .top {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 68px;
    padding: 8px 12px 8px 20px;
    background: var(--c-surface);
    border-bottom: 1px solid var(--c-line);
  }

  .top.small {
    min-height: 56px;
    padding: 6px 8px;
    gap: 8px;
  }

  .who {
    flex: 1;
    min-width: 0;
  }

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.25;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .who p {
    margin: 0;
    font-size: 14px;
    color: var(--c-soft);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tag {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: var(--c-hover);
  }

  .scroll {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 40px 20px 16px;
    display: flex;
    flex-direction: column;
  }

  .scroll > :first-child {
    margin-top: auto;
  }

  .jump {
    position: absolute;
    left: 50%;
    bottom: 100%;
    transform: translate(-50%, -12px);
    z-index: 2;
  }

  .foot {
    position: relative;
  }
`

const Line = styled.div<{ $new?: boolean }>`
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0 6px;
  font-size: 14px;
  font-weight: 600;
  color: ${(p) => (p.$new ? 'var(--c-link)' : 'var(--c-soft)')};

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: ${(p) => (p.$new ? 'var(--c-link)' : 'var(--c-line)')};
  }
`

const Start = styled.div`
  padding: 24px 0 4px;
  color: var(--c-soft);

  strong {
    display: block;
    font-size: 20px;
    letter-spacing: -0.02em;
    color: var(--c-text);
  }

  p {
    margin: 4px 0 0;
    max-width: 48ch;
  }
`

const Row = styled.div<{ $own: boolean; $first: boolean }>`
  --dot-edge: var(--c-thread);
  display: grid;
  grid-template-columns: ${(p) => (p.$own ? 'minmax(0, 1fr)' : '36px minmax(0, 1fr)')};
  justify-items: ${(p) => (p.$own ? 'end' : 'start')};
  gap: 0 10px;
  margin-top: ${(p) => (p.$first ? 14 : 3)}px;

  .meta {
    grid-column: ${(p) => (p.$own ? 1 : 2)};
    margin-bottom: 3px;
    font-size: 14px;
    color: var(--c-soft);
  }

  .meta b {
    margin-right: 8px;
    font-weight: 600;
    color: var(--c-text);
  }

  .face {
    grid-column: 1;
    grid-row: 1 / span 2;
  }

  .message {
    position: relative;
    grid-column: ${(p) => (p.$own ? 1 : 2)};
    max-width: min(88%, 640px);
    display: grid;
    grid-template-columns: minmax(0, auto);
    justify-items: ${(p) => (p.$own ? 'end' : 'start')};
    border-radius: 12px;
  }

  .message:focus-visible {
    outline: 3px solid var(--c-accent);
    outline-offset: 2px;
  }

  .bubble {
    max-width: 100%;
    padding: 8px 13px;
    border: 1px solid ${(p) => (p.$own ? 'var(--c-own-edge)' : 'var(--c-other-edge)')};
    border-radius: 12px;
    background: ${(p) => (p.$own ? 'var(--c-own)' : 'var(--c-other)')};
    font-size: var(--c-size);
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    transition: box-shadow 0.3s;
    ${formatted}
  }

  .bubble.found {
    box-shadow: 0 0 0 3px var(--c-accent);
  }

  .bubble.big {
    padding: 0;
    border-color: transparent;
    background: none;
    font-size: 36px;
    line-height: 1.2;
  }

  .bubble a {
    color: var(--c-link);
  }

  .mention {
    font-weight: 600;
    color: var(--c-link);
  }

  .mention.me {
    padding: 1px 4px;
    border-radius: 4px;
    background: var(--c-mark);
    color: var(--c-text);
  }

  .quote {
    display: block;
    width: 100%;
    margin: 2px 0 6px;
    padding: 6px 10px;
    border: none;
    border-radius: 8px;
    background: var(--c-hover);
    color: var(--c-soft);
    font: inherit;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .quote b {
    color: var(--c-text);
    font-weight: 600;
  }

  .edited {
    margin-left: 8px;
    font-size: 13px;
    color: var(--c-soft);
  }

  .reactions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;
  }

  .reactions button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 30px;
    padding: 0 9px;
    border: 1px solid var(--c-line);
    border-radius: 8px;
    background: var(--c-surface);
    color: var(--c-text);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }

  .reactions button[aria-pressed='true'] {
    border-color: var(--c-link);
    background: var(--c-own);
  }

  /* Shown for the message under the pointer, or the one you tapped or tabbed to. */
  .tools {
    position: absolute;
    ${(p) => (p.$own ? 'right' : 'left')}: 0;
    bottom: calc(100% - 8px);
    z-index: 2;
    display: flex;
    padding: 2px;
    border: 1px solid var(--c-line);
    border-radius: 10px;
    background: var(--c-surface);
    box-shadow: 0 4px 14px rgb(18 38 43 / 0.16);
    visibility: hidden;
  }

  .message:focus-within .tools,
  .message.acting .tools {
    visibility: visible;
  }

  @media (hover: hover) {
    .message:hover .tools {
      visibility: visible;
    }
  }

  .tools button {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: none;
    border-radius: 8px;
    background: none;
    color: var(--c-text);
    font-size: 19px;
    cursor: pointer;
  }

  .tools button:hover {
    background: var(--c-hover);
  }

  @media (max-width: 760px) {
    .tools button {
      width: 40px;
      height: 44px;
    }
  }
`

const dayOf = (ms: number) => new Date(ms).toDateString()

function dayLabel(ms: number) {
  const now = new Date()
  if (dayOf(ms) === now.toDateString()) return 'Today'
  if (dayOf(ms) === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()) return 'Yesterday'
  const at = new Date(ms)
  return at.toLocaleDateString([], {
    weekday: 'long', day: 'numeric', month: 'long', ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

interface Props {
  conversation: Conversation
  // Goes back to the list. Without it there is no back button.
  onBack?: () => void
  backLabel?: string
  // Closes the panel in the game.
  onClose?: () => void
}

export default function Thread({ conversation, onBack, backLabel = 'All chats', onClose }: Props) {
  const { key, kind, messages, loaded } = conversation
  const dispatch = useAppDispatch()
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const myName = useAppSelector((state) => state.user.savedProfile?.name ?? '')
  const teamId = useAppSelector((state) => state.account.currentTeam?.id ?? '')
  const pinned = useAppSelector((state) => state.messages.memory.pinned.includes(key))
  const jumpTo = useAppSelector((state) => state.messages.jumpTo)
  const { people, knowsOffice } = useTeamPeople(teamId)

  const [replying, setReplying] = useState<ChatItem | null>(null)
  const [editing, setEditing] = useState<ChatItem | null>(null)
  const [deleting, setDeleting] = useState<ChatItem | null>(null)
  const [acting, setActing] = useState<string | null>(null)
  const [found, setFound] = useState<string | null>(null)
  const [picker, setPicker] = useState<{ at: HTMLElement; id: string } | null>(null)
  const [atBottom, setAtBottom] = useState(true)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const before = useRef<{ first?: string; last?: string; height: number }>({ height: 0 })
  // The "New" line stays where it was until you leave the conversation.
  const [newFromId, setNewFromId] = useState(conversation.newFromId)
  if (conversation.newFromId && conversation.newFromId !== newFromId) setNewFromId(conversation.newFromId)

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network
  const personOf = (userId: string) => people.find((p) => p.userId === userId)
  const other = kind === 'dm' ? personOf(key.slice('dm:'.length)) : undefined
  const title = other?.name ?? conversation.title
  const inMeeting = useAppSelector((state) => state.meeting.room !== null)
  const resting = other?.status === PlayerStatus.DND
  const busy = useAppSelector((state) => !!(state.call.ringing || state.call.joining || state.call.outgoing.length))

  // On screen means read. Coming back to the browser tab counts too.
  useEffect(() => {
    const seen = () => {
      if (document.hidden) return
      dispatch(viewConversation(key))
      clearAlert(key)
    }
    seen()
    document.addEventListener('visibilitychange', seen)
    return () => {
      document.removeEventListener('visibilitychange', seen)
      dispatch(viewConversation(null))
    }
  }, [key, dispatch])

  // New messages scroll into view when you are at the bottom or wrote them. Older ones loaded above
  // leave what you were reading where it was.
  const first = messages[0]?.id
  const last = messages[messages.length - 1]
  useLayoutEffect(() => {
    const el = scroll.current
    if (!el) return
    const was = before.current
    const grew = el.scrollHeight !== was.height
    if (was.last === undefined || (grew && atBottom) || (last && last.id !== was.last && last.senderId === myUserId)) el.scrollTop = el.scrollHeight
    else if (was.first !== first && was.last === last?.id) el.scrollTop += el.scrollHeight - was.height
    before.current = { first, last: last?.id, height: el.scrollHeight }
  })

  // The message box growing, or a phone's keyboard opening, must not cover the last message.
  const stick = useRef(atBottom)
  stick.current = atBottom
  useEffect(() => {
    const el = scroll.current!
    const watch = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const show = (id: string) => {
    const el = scroll.current?.querySelector(`[data-id="${CSS.escape(id)}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center' })
    setFound(id)
  }
  useEffect(() => {
    if (!found) return
    const timer = setTimeout(() => setFound(null), 1800)
    return () => clearTimeout(timer)
  }, [found])
  useEffect(() => {
    if (!jumpTo || !messages.some((m) => m.id === jumpTo)) return
    show(jumpTo)
    dispatch(setJumpTo(null))
  }, [jumpTo, messages, dispatch])

  const onScroll = () => {
    const el = scroll.current!
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM)
  }
  const loadOlder = async () => {
    setLoadingOlder(true)
    await network().loadOlderMessages(key)
    setLoadingOlder(false)
  }

  const stop = () => {
    setReplying(null)
    setEditing(null)
  }
  const edit = (m: ChatItem) => {
    setReplying(null)
    setEditing(m)
    setActing(null)
  }
  const send = async (text: string) => {
    if (editing) {
      const ok = text.trim() === editing.text || (await network().editChatMessage(key, editing.id, text))
      if (ok) setEditing(null)
      return ok
    }
    const quote = replying && { id: replying.id, name: replying.name, text: replying.text.slice(0, 140) }
    const ok = await network().sendChatMessage(key, text, quote ?? undefined)
    if (ok) setReplying(null)
    return ok
  }
  const react = (id: string, emoji: string) => {
    setActing(null)
    network().reactToMessage(key, id, emoji)
  }

  const nameOf = (userId: string) => (userId === myUserId ? 'You' : personOf(userId)?.name ?? 'Someone')
  const names = people.map((p) => p.name)
  const status = statusOf(other)

  let about = ''
  if (kind === 'dm') about = [other?.jobTitle, status?.label ?? (other && knowsOffice ? 'Not in the office' : '')].filter(Boolean).join(', ')
  else if (people.length > 0) about = people.length === 1 ? 'Just you so far' : `Everyone on the team, ${people.length} people`

  return (
    <Frame>
      <header className={onClose || (onBack && !onClose) ? 'top small' : 'top'}>
        {onBack && (
          <Tooltip title={backLabel}>
            <IconButton color="inherit" aria-label={backLabel} onClick={onBack} sx={{ width: 44, height: 44 }}>
              <BackIcon />
            </IconButton>
          </Tooltip>
        )}
        {kind === 'dm' ? <Person name={title} person={other} size={40} /> : <span className="tag"><ChannelIcon fontSize="small" /></span>}
        <div className="who">
          <h2>{title}</h2>
          {about && <p>{about}</p>}
        </div>
        {kind === 'dm' && other && !inMeeting && (
          <Tooltip title={resting ? `${title} has Do Not Disturb on` : `Call ${title}`}>
            <span>
              <IconButton color="inherit" aria-label={`Call ${title}`} disabled={resting || busy} onClick={() => network().calls.call({ userId: other.userId, name: title })} sx={{ width: 44, height: 44 }}>
                <CallIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        )}
        <Tooltip title={pinned ? 'Unpin from the top of your list' : 'Pin to the top of your list'}>
          <IconButton color="inherit" aria-label={pinned ? 'Unpin chat' : 'Pin chat'} onClick={() => dispatch(togglePinned(key))} sx={{ width: 44, height: 44 }}>
            {pinned ? <PinIcon weight="fill" fontSize="small" /> : <PinIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
        {onClose && (
          <Tooltip title="Close messages">
            <IconButton color="inherit" aria-label="Close messages" onClick={onClose} sx={{ width: 44, height: 44 }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </header>

      <div className="scroll" ref={scroll} onScroll={onScroll} role="log" aria-label={`Messages with ${title}`} tabIndex={-1}>
        {!loaded && messages.length === 0 && <Start role="status">Loading messages…</Start>}
        {loaded && !conversation.older && (
          <Start>
            <strong>{kind === 'dm' ? title : `# ${title}`}</strong>
            <p>
              {kind === 'dm'
                ? `This is the start of your chat with ${title}. Only the two of you can see it.`
                : 'This is the start of the channel. Everyone on your team can read and write here.'}
            </p>
          </Start>
        )}
        {loaded && conversation.older && (
          <Button onClick={loadOlder} disabled={loadingOlder} sx={{ alignSelf: 'center', color: 'var(--c-link)' }}>
            {loadingOlder ? <CircularProgress size={18} color="inherit" /> : 'Show older messages'}
          </Button>
        )}

        {messages.map((m, i) => {
          const prev = messages[i - 1]
          const own = m.senderId === myUserId
          const newDay = !prev || dayOf(prev.createdAt) !== dayOf(m.createdAt)
          const isNew = m.id === newFromId
          const starts = newDay || isNew || prev.senderId !== m.senderId || m.createdAt - prev.createdAt > GROUP_WITHIN
          const sender = personOf(m.senderId)
          const name = sender?.name ?? m.name
          const reactions = Object.entries(m.reactions ?? {})
          return (
            <React.Fragment key={m.id}>
              {newDay && <Line>{dayLabel(m.createdAt)}</Line>}
              {isNew && <Line $new>New</Line>}
              <Row $own={own} $first={starts}>
                {starts && !own && <div className="face"><Person name={name} person={sender} size={36} /></div>}
                {starts && (
                  <div className="meta">
                    {!own && <b>{name}</b>}
                    {formatClock(m.createdAt)}
                  </div>
                )}
                <div
                  className={acting === m.id ? 'message acting' : 'message'}
                  data-id={m.id}
                  tabIndex={0}
                  role="article"
                  aria-label={`${own ? 'You' : name}, ${formatClock(m.createdAt)}: ${plainText(m.text)}`}
                >
                  <div
                    className={['bubble', found === m.id && 'found', isOnlyEmoji(m.text) && !m.replyTo && 'big'].filter(Boolean).join(' ')}
                    title={formatClock(m.createdAt)}
                    onClick={() => setActing(acting === m.id ? null : m.id)}
                  >
                    {m.replyTo && (
                      <button type="button" className="quote" onClick={(e) => { e.stopPropagation(); show(m.replyTo!.id) }}>
                        <b>{m.replyTo.name}</b> {plainText(m.replyTo.text)}
                      </button>
                    )}
                    <MessageText text={m.text} names={names} myName={myName} />
                    {m.edited && <span className="edited">Edited</span>}
                  </div>
                  {reactions.length > 0 && (
                    <div className="reactions">
                      {reactions.map(([emoji, who]) => (
                        <Tooltip key={emoji} title={who.map(nameOf).join(', ')}>
                          <button
                            type="button"
                            aria-pressed={who.includes(myUserId)}
                            aria-label={`${emoji} ${who.map(nameOf).join(', ')}`}
                            onClick={() => react(m.id, emoji)}
                          >
                            <span>{emoji}</span>
                            {who.length}
                          </button>
                        </Tooltip>
                      ))}
                    </div>
                  )}
                  <div className="tools" role="toolbar" aria-label="Message actions">
                    {QUICK_REACTIONS.slice(0, own ? 2 : 4).map((q) => (
                      <button key={q.emoji} type="button" title={`React with ${q.name}`} aria-label={`React with ${q.name}`} onClick={() => react(m.id, q.emoji)}>
                        {q.emoji}
                      </button>
                    ))}
                    <button type="button" title="More reactions" aria-label="More reactions" onClick={(e) => setPicker({ at: e.currentTarget, id: m.id })}>
                      <ReactIcon fontSize="small" />
                    </button>
                    <button type="button" title="Reply" aria-label="Reply" onClick={() => { setEditing(null); setReplying(m); setActing(null) }}>
                      <ReplyIcon fontSize="small" />
                    </button>
                    {own && (
                      <>
                        <button type="button" title="Edit" aria-label="Edit message" onClick={() => edit(m)}>
                          <EditIcon fontSize="small" />
                        </button>
                        <button type="button" title="Delete" aria-label="Delete message" onClick={() => setDeleting(m)}>
                          <DeleteIcon fontSize="small" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </Row>
            </React.Fragment>
          )
        })}
      </div>

      <div className="foot">
        {!atBottom && (
          <Button
            className="jump"
            variant="outlined"
            size="small"
            startIcon={<ToBottomIcon />}
            onClick={() => { scroll.current!.scrollTop = scroll.current!.scrollHeight }}
            sx={{ backgroundColor: 'var(--c-surface)', color: 'var(--c-text)', '&&:hover': { backgroundColor: 'var(--c-surface)' } }}
          >
            Latest messages
          </Button>
        )}
        <Composer
          key={key}
          conversationKey={key}
          placeholder={kind === 'room' ? `Message #${title}` : `Message ${title}`}
          mentionable={kind === 'room' ? people.filter((p) => p.userId !== myUserId) : []}
          replying={replying}
          editing={editing}
          onCancel={stop}
          onEditLast={() => {
            const mine = [...messages].reverse().find((m) => m.senderId === myUserId)
            if (mine) edit(mine)
          }}
          onSend={send}
          offerNotify
        />
      </div>

      <EmojiPicker
        anchor={picker?.at ?? null}
        onClose={() => setPicker(null)}
        onPick={(emoji) => { if (picker) react(picker.id, emoji) }}
      />

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} aria-labelledby="delete-message">
        <DialogTitle id="delete-message">Delete this message?</DialogTitle>
        <DialogContent>It disappears for everyone, and you can’t get it back.</DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setDeleting(null)}>Keep it</Button>
          <Button
            color="error"
            autoFocus
            onClick={() => {
              if (editing?.id === deleting!.id) setEditing(null)
              network().deleteChatMessage(key, deleting!.id)
              setDeleting(null)
            }}
          >
            Delete message
          </Button>
        </DialogActions>
      </Dialog>
    </Frame>
  )
}
