import React, { useLayoutEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import {
  BellIcon, BoldIcon, BulletsIcon, CheckIcon, CloseIcon, CodeBlockIcon, CodeIcon, EnterKeyIcon, FormatIcon, ItalicIcon, LinkIcon,
  MentionIcon, MicIcon, NumbersIcon, QuoteIcon, SendIcon, ShiftKeyIcon, SmileIcon, StrikeIcon,
} from '../../icons'

import phaserGame from '../../PhaserGame'
import Bootstrap from '../../scenes/Bootstrap'
import store from '../../stores'
import { useAppDispatch } from '../../hooks'
import { setFocused } from '../../stores/ChatStore'
import type { ChatItem } from '../../stores/MessagesStore'
import { addToast } from '../../stores/ToastStore'
import { PHONE } from '../../theme/workspace'
import { CAN_DICTATE, useDictation } from '../../utils/dictation'
import { plainText } from '../../utils/formatting'
import { canAskToNotify, dontAskToNotify } from '../../utils/notify'
import type { TeamPerson } from '../../utils/teamPeople'
import EmojiPicker from './EmojiPicker'
import Person from './Person'

const MAX_LENGTH = 1000
const MAX_NAMES = 6
const FORMAT_KEY = 'workverse_chat_format'

// What goes around the chosen words, or in front of the chosen lines.
const AROUND = [
  { name: 'Bold', keys: 'Ctrl+B', mark: '**', Icon: BoldIcon },
  { name: 'Italic', keys: 'Ctrl+I', mark: '_', Icon: ItalicIcon },
  { name: 'Strikethrough', mark: '~~', Icon: StrikeIcon },
]
const LINES = [
  { name: 'Numbered list', mark: '1. ', has: /^\d{1,3}\. /, Icon: NumbersIcon },
  { name: 'Bulleted list', mark: '- ', has: /^[-*] /, Icon: BulletsIcon },
  { name: 'Quote', mark: '> ', has: /^> ?/, Icon: QuoteIcon },
]

const Bar = styled.div`
  position: relative;
  flex: none;
  padding: 10px 16px calc(14px + var(--under-bar, 0px));
  background: var(--c-surface);
  border-top: 1px solid var(--c-line);

  .about {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 0 8px 4px;
    font-size: 14px;
    color: var(--c-soft);
  }

  .about span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .about b {
    color: var(--c-text);
    font-weight: 600;
  }

  .field {
    container-type: inline-size;
    border: 1px solid var(--c-field);
    border-radius: 14px;
    background: var(--c-surface);
  }

  .field:focus-within {
    border-color: var(--c-accent);
    outline: 3px solid var(--c-ring);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 0 8px;
  }

  /* On a narrow screen the row scrolls sideways. */
  .format {
    padding-top: 6px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .row .divider {
    flex: none;
    width: 1px;
    height: 20px;
    margin: 0 5px;
    background: var(--c-line);
  }

  .row button {
    display: grid;
    place-items: center;
    flex: none;
    width: 34px;
    height: 34px;
    padding: 0;
    border: none;
    border-radius: 9px;
    background: none;
    color: var(--c-soft);
    font-size: 20px;
    cursor: pointer;
  }

  .row.main button {
    width: 40px;
    height: 40px;
    font-size: 22px;
  }

  .row button:hover {
    background: var(--c-hover);
    color: var(--c-text);
  }

  .row button[aria-pressed='true'] {
    background: var(--c-hover);
    color: var(--c-text);
  }

  .row button:focus-visible {
    outline: 2px solid var(--c-accent);
    outline-offset: -2px;
  }

  .row button.listening {
    background: #d92d20;
    color: #ffffff;
  }

  .row button.send {
    background: var(--c-accent);
    color: #ffffff;
  }

  .row button.send:hover {
    filter: brightness(1.1);
  }

  .main {
    padding: 0 6px 6px;
  }

  .space {
    flex: 1;
  }

  .hint {
    display: none;
    align-items: center;
    gap: 4px;
    margin-right: 6px;
    font-size: 13px;
    color: var(--c-soft);
    white-space: nowrap;
  }

  .hint kbd {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border: 1px solid var(--c-line);
    border-radius: 6px;
    font-size: 13px;
  }

  @container (min-width: 460px) {
    .hint {
      display: flex;
    }
  }

  /* Looks like a tab standing up behind the box. */
  .ask {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: -14px;
    padding: 6px 6px 20px 16px;
    border: 1px solid var(--c-line);
    border-radius: 14px 14px 0 0;
    background: var(--c-hover);
    color: var(--c-soft);
    font-size: 14px;
  }

  .ask p {
    flex: 1;
    margin: 0;
  }

  .ask button {
    flex: none;
    height: 34px;
    border: none;
    border-radius: 9px;
    background: none;
    color: var(--c-text);
    font: inherit;
    cursor: pointer;
  }

  .ask .allow {
    padding: 0 14px;
    background: var(--c-surface);
    border: 1px solid var(--c-line);
    font-weight: 650;
  }

  .ask .no {
    display: grid;
    place-items: center;
    width: 34px;
  }

  .ask button:hover {
    background: var(--c-line);
  }

  .ask button:focus-visible {
    outline: 2px solid var(--c-accent);
  }

  @media (hover: hover) {
    @container (max-width: 360px) {
      .format {
        gap: 0;
      }

      .format button {
        width: 28px;
      }

      .row .divider {
        margin: 0 3px;
      }
    }
  }

  @media (hover: none) {
    .hint {
      display: none !important;
    }

    .format button {
      width: 40px;
      height: 40px;
    }
  }

  .names {
    position: absolute;
    left: 16px;
    bottom: calc(100% - 4px);
    z-index: 3;
    width: 280px;
    max-width: calc(100% - 32px);
    margin: 0;
    padding: 6px;
    list-style: none;
    background: var(--c-surface);
    border: 1px solid var(--c-line);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgb(18 38 43 / 0.2);
  }

  .names li {
    --dot-edge: var(--c-surface);
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 4px 10px;
    border-radius: 8px;
    cursor: pointer;
  }

  .names li[aria-selected='true'] {
    background: var(--c-hover);
  }
`

// Unsent text, kept while you look at another conversation.
const drafts: Record<string, string> = {}

interface Props {
  conversationKey: string
  placeholder: string
  // People to offer after an @. Empty in a direct message.
  mentionable: TeamPerson[]
  replying: ChatItem | null
  editing: ChatItem | null
  onCancel: () => void
  onEditLast: () => void
  onSend: (text: string) => Promise<boolean>
  // Offers notifications, for conversations that can give them.
  offerNotify?: boolean
}

export default function Composer({ conversationKey, placeholder, mentionable, replying, editing, onCancel, onEditLast, onSend, offerNotify = false }: Props) {
  const dispatch = useAppDispatch()
  const [text, setText] = useState(drafts[conversationKey] ?? '')
  const [caret, setCaret] = useState(0)
  const [chosen, setChosen] = useState(0)
  const [namesClosed, setNamesClosed] = useState(false)
  const [emojiAt, setEmojiAt] = useState<HTMLElement | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  // Where the caret goes, or what to select, once the text has changed.
  const moveTo = useRef<[number, number] | null>(null)
  const [formatting, setFormatting] = useState(() => (localStorage.getItem(FORMAT_KEY) ?? (window.matchMedia(PHONE).matches ? 'off' : 'on')) === 'on')
  const [asking, setAsking] = useState(() => offerNotify && canAskToNotify())

  // Editing borrows the box, then gives the draft back.
  const [editingId, setEditingId] = useState<string | null>(null)
  if ((editing?.id ?? null) !== editingId) {
    setEditingId(editing?.id ?? null)
    setText(editing ? editing.text : drafts[conversationKey] ?? '')
  }

  useLayoutEffect(() => {
    if (editing || replying) input.current?.focus()
  }, [editing, replying])

  useLayoutEffect(() => {
    if (moveTo.current === null) return
    input.current?.focus()
    input.current?.setSelectionRange(...moveTo.current)
    setCaret(moveTo.current[1])
    moveTo.current = null
  }, [text])

  const change = (next: string) => {
    setText(next)
    if (!editing) drafts[conversationKey] = next
  }
  const selection = (): [number, number] => [input.current?.selectionStart ?? text.length, input.current?.selectionEnd ?? text.length]
  // Puts text in place of what is between two points, then selects part of it, or moves to its end.
  const insert = (what: string, [from, to] = selection(), select: [number, number] = [what.length, what.length]) => {
    const next = text.slice(0, from) + what + text.slice(to)
    if (next.length > MAX_LENGTH) return
    moveTo.current = [from + select[0], from + select[1]]
    change(next)
  }

  const putAround = (mark: string) => {
    const [from, to] = selection()
    const n = mark.length
    const words = text.slice(from, to)
    if (text.slice(from - n, from) === mark && text.slice(to, to + n) === mark) insert(words, [from - n, to + n], [0, words.length])
    else insert(mark + words + mark, [from, to], [n, n + words.length])
  }
  const putInFront = ({ mark, has }: (typeof LINES)[number]) => {
    const [from, to] = selection()
    const start = text.lastIndexOf('\n', from - 1) + 1
    const end = text.indexOf('\n', to) < 0 ? text.length : text.indexOf('\n', to)
    const lines = text.slice(start, end).split('\n')
    const off = lines.every((l) => has.test(l))
    const next = lines.map((l, i) => {
      const words = LINES.reduce((rest, kind) => rest.replace(kind.has, ''), l)
      return off ? words : (mark === '1. ' ? `${i + 1}. ` : mark) + words
    })
    const all = next.join('\n')
    insert(all, [start, end], [from === to ? all.length : 0, all.length])
  }
  const putLink = () => {
    const [from, to] = selection()
    const words = text.slice(from, to)
    if (/^https?:\/\/\S+$/.test(words)) insert(`[](${words})`, [from, to], [1, 1])
    else insert(`[${words || 'words'}](https://)`, [from, to], words ? [words.length + 3, words.length + 11] : [1, 6])
  }
  const putCodeBlock = () => {
    const [from, to] = selection()
    const before = from > 0 && text[from - 1] !== '\n' ? '\n```\n' : '```\n'
    insert(`${before}${text.slice(from, to)}\n\`\`\``, [from, to], [before.length, before.length + to - from])
  }

  const { listening, start: listen, stop: stopListening } = useDictation(
    (words) => {
      const [, at] = selection()
      insert((at > 0 && !/\s/.test(text[at - 1]) ? ' ' : '') + words, [at, at])
    },
    (message) => dispatch(addToast({ type: 'info', message }))
  )

  const toggleFormatting = () => {
    localStorage.setItem(FORMAT_KEY, formatting ? 'off' : 'on')
    setFormatting(!formatting)
  }
  const allowNotify = async () => {
    const { alert } = store.getState()
    if (alert.state === 'off') await (phaserGame.scene.keys.bootstrap as Bootstrap).network.alerts.turnOn()
    else await Notification.requestPermission()
    setAsking(false)
  }

  const typed = mentionable.length > 0 && !namesClosed ? /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, caret)) : null
  const wanted = typed?.[1].toLowerCase() ?? ''
  const names = typed
    ? mentionable.filter((p) => p.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(wanted))).slice(0, MAX_NAMES)
    : []
  const at = Math.min(chosen, names.length - 1)
  const mention = (p: TeamPerson) => insert(`@${p.name} `, [caret - wanted.length - 1, caret])

  const send = async () => {
    const sending = text
    if (!sending.trim()) return
    stopListening()
    change('')
    // Not sent: put it back, unless something new was typed meanwhile.
    if (!(await onSend(sending)) && !input.current?.value) change(sending)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (names.length > 0) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setChosen((at + (e.key === 'ArrowDown' ? 1 : names.length - 1)) % names.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        mention(names[at])
        return
      }
      if (e.key === 'Escape') {
        e.stopPropagation()
        setNamesClosed(true)
        return
      }
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && ['b', 'i'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      putAround(e.key.toLowerCase() === 'b' ? '**' : '_')
    } else if (e.key === 'Escape' && (editing || replying)) {
      e.stopPropagation()
      onCancel()
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    } else if (e.key === 'Enter') {
      // The next line of a list starts itself. An empty one ends the list.
      const [from, to] = selection()
      const start = text.lastIndexOf('\n', from - 1) + 1
      const item = /^([-*] |> |(\d{1,3})\. )(.*)$/.exec(text.slice(start, from))
      if (!item || from !== to) return
      e.preventDefault()
      if (item[3]) insert(`\n${item[2] ? `${Number(item[2]) + 1}. ` : item[1]}`)
      else insert('', [start, from])
    } else if (e.key === 'ArrowUp' && !text && !editing) {
      e.preventDefault()
      onEditLast()
    }
  }

  const button = (name: string, icon: React.ReactNode, onClick: (e: React.MouseEvent<HTMLElement>) => void, more: React.ButtonHTMLAttributes<HTMLButtonElement> = {}) => (
    <button key={name} type="button" aria-label={name} title={name} onClick={onClick} {...more}>
      {icon}
    </button>
  )

  const listId = `names-${conversationKey}`
  return (
    <Bar>
      {names.length > 0 && (
        <ul className="names" role="listbox" id={listId} aria-label="People to mention">
          {names.map((p, i) => (
            <li
              key={p.userId}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === at}
              onMouseEnter={() => setChosen(i)}
              // Keeps the caret in the box.
              onMouseDown={(e) => { e.preventDefault(); mention(p) }}
            >
              <Person name={p.name} person={p} size={28} />
              {p.name}
            </li>
          ))}
        </ul>
      )}
      {(editing || replying) && (
        <div className="about">
          {editing ? <span><b>Editing your message</b></span> : <span>Replying to <b>{replying!.name}</b>: {plainText(replying!.text)}</span>}
          <Tooltip title={editing ? 'Stop editing' : 'Cancel reply'}>
            <IconButton size="small" color="inherit" aria-label={editing ? 'Stop editing' : 'Cancel reply'} onClick={onCancel}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </div>
      )}
      {asking && (
        <div className="ask">
          <BellIcon fontSize="small" />
          <p>Get notified about mentions and direct messages</p>
          <button type="button" className="allow" onClick={allowNotify}>Allow</button>
          <button type="button" className="no" aria-label="Not now" title="Not now" onClick={() => { dontAskToNotify(); setAsking(false) }}>
            <CloseIcon fontSize="small" />
          </button>
        </div>
      )}
      {/* A press on a button keeps the caret, and what is selected, in the box. */}
      <div className="field" onMouseDown={(e) => { if ((e.target as HTMLElement).closest('button')) e.preventDefault() }}>
        {formatting && (
          <div className="row format" role="toolbar" aria-label="Formatting">
            {AROUND.map(({ name, keys, mark, Icon }) => button(name, <Icon fontSize="inherit" />, () => putAround(mark), { title: keys ? `${name} (${keys})` : name }))}
            <span className="divider" />
            {button('Link', <LinkIcon fontSize="inherit" />, putLink)}
            <span className="divider" />
            {LINES.map((kind) => button(kind.name, <kind.Icon fontSize="inherit" />, () => putInFront(kind)))}
            <span className="divider" />
            {button('Code', <CodeIcon fontSize="inherit" />, () => putAround('`'))}
            {button('Code block', <CodeBlockIcon fontSize="inherit" />, putCodeBlock)}
          </div>
        )}
        <InputBase
          fullWidth
          multiline
          maxRows={8}
          inputRef={input}
          value={text}
          onChange={(e) => {
            change(e.target.value)
            setCaret(e.target.selectionStart ?? e.target.value.length)
            setNamesClosed(false)
            setChosen(0)
          }}
          onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
          onKeyDown={onKeyDown}
          onFocus={() => dispatch(setFocused(true))}
          onBlur={() => dispatch(setFocused(false))}
          placeholder={placeholder}
          inputProps={{
            'aria-label': placeholder, maxLength: MAX_LENGTH,
            ...(names.length > 0 ? { 'aria-controls': listId, 'aria-activedescendant': `${listId}-${at}` } : {}),
          }}
          sx={{ display: 'flex', fontSize: 16, lineHeight: 1.45, color: 'var(--c-text)', p: '10px 14px 8px' }}
        />
        <div className="row main">
          {button(formatting ? 'Hide formatting' : 'Show formatting', <FormatIcon fontSize="inherit" />, toggleFormatting, { 'aria-pressed': formatting })}
          {button('Add an emoji', <SmileIcon fontSize="inherit" />, (e) => setEmojiAt(e.currentTarget))}
          {mentionable.length > 0 && button('Mention someone', <MentionIcon fontSize="inherit" />, () => insert(!text || /\s$/.test(text) ? '@' : ' @'))}
          <span className="space" />
          <span className="hint" aria-hidden="true">
            <kbd><ShiftKeyIcon fontSize="inherit" /></kbd>
            <kbd><EnterKeyIcon fontSize="inherit" /></kbd>
            new line
          </span>
          {CAN_DICTATE && button(listening ? 'Stop speech typing' : 'Type by speaking', <MicIcon fontSize="inherit" />, listening ? stopListening : listen, listening ? { className: 'listening' } : {})}
          {text.trim() && button(editing ? 'Save message' : 'Send message', editing ? <CheckIcon fontSize="inherit" /> : <SendIcon fontSize="inherit" weight="fill" />, send, { className: 'send' })}
        </div>
      </div>
      <EmojiPicker anchor={emojiAt} onClose={() => setEmojiAt(null)} onPick={(emoji) => insert(emoji)} />
    </Bar>
  )
}
