import React, { useLayoutEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import CloseIcon from '@mui/icons-material/Close'
import CheckIcon from '@mui/icons-material/Check'
import SendIcon from '@mui/icons-material/Send'
import EmojiIcon from '@mui/icons-material/SentimentSatisfiedAlt'
import MentionIcon from '@mui/icons-material/AlternateEmail'

import { useAppDispatch } from '../../hooks'
import { setFocused } from '../../stores/ChatStore'
import type { ChatItem } from '../../stores/MessagesStore'
import type { TeamPerson } from '../../utils/teamPeople'
import EmojiPicker from './EmojiPicker'
import Person from './Person'

const MAX_LENGTH = 1000
const MAX_NAMES = 6

const Bar = styled.div`
  position: relative;
  flex: none;
  padding: 10px 16px 14px;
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
    display: flex;
    align-items: flex-end;
    gap: 2px;
    padding: 2px 4px 2px 14px;
    border: 2px solid var(--c-field);
    border-radius: 8px;
  }

  .field:focus-within {
    border-color: var(--c-accent);
    outline: 3px solid var(--c-ring);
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
}

export default function Composer({ conversationKey, placeholder, mentionable, replying, editing, onCancel, onEditLast, onSend }: Props) {
  const dispatch = useAppDispatch()
  const [text, setText] = useState(drafts[conversationKey] ?? '')
  const [caret, setCaret] = useState(0)
  const [chosen, setChosen] = useState(0)
  const [namesClosed, setNamesClosed] = useState(false)
  const [emojiAt, setEmojiAt] = useState<HTMLElement | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const moveTo = useRef<number | null>(null)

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
    input.current?.setSelectionRange(moveTo.current, moveTo.current)
    setCaret(moveTo.current)
    moveTo.current = null
  }, [text])

  const change = (next: string) => {
    setText(next)
    if (!editing) drafts[conversationKey] = next
  }
  const insert = (what: string, from = input.current?.selectionStart ?? text.length, to = input.current?.selectionEnd ?? text.length) => {
    const next = (text.slice(0, from) + what + text.slice(to)).slice(0, MAX_LENGTH)
    moveTo.current = Math.min(from + what.length, next.length)
    change(next)
  }

  const typed = mentionable.length > 0 && !namesClosed ? /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, caret)) : null
  const wanted = typed?.[1].toLowerCase() ?? ''
  const names = typed
    ? mentionable.filter((p) => p.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(wanted))).slice(0, MAX_NAMES)
    : []
  const at = Math.min(chosen, names.length - 1)
  const mention = (p: TeamPerson) => insert(`@${p.name} `, caret - wanted.length - 1, caret)

  const send = async () => {
    const sending = text
    if (!sending.trim()) return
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
    if (e.key === 'Escape' && (editing || replying)) {
      e.stopPropagation()
      onCancel()
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    } else if (e.key === 'ArrowUp' && !text && !editing) {
      e.preventDefault()
      onEditLast()
    }
  }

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
          {editing ? <span><b>Editing your message</b></span> : <span>Replying to <b>{replying!.name}</b>: {replying!.text}</span>}
          <Tooltip title={editing ? 'Stop editing' : 'Cancel reply'}>
            <IconButton size="small" color="inherit" aria-label={editing ? 'Stop editing' : 'Cancel reply'} onClick={onCancel}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </div>
      )}
      <div className="field">
        <InputBase
          fullWidth
          multiline
          maxRows={6}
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
          sx={{ fontSize: 16, lineHeight: 1.45, color: 'var(--c-text)', py: '10px' }}
        />
        {mentionable.length > 0 && (
          <Tooltip title="Mention someone">
            <IconButton color="inherit" aria-label="Mention someone" sx={{ width: 44, height: 44 }} onClick={() => insert(!text || /\s$/.test(text) ? '@' : ' @')}>
              <MentionIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title="Add an emoji">
          <IconButton color="inherit" aria-label="Add an emoji" sx={{ width: 44, height: 44 }} onClick={(e) => setEmojiAt(e.currentTarget)}>
            <EmojiIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={editing ? 'Save' : 'Send'}>
          <span>
            <IconButton aria-label={editing ? 'Save message' : 'Send message'} disabled={!text.trim()} onClick={send} sx={{ width: 44, height: 44, color: 'var(--c-link)' }}>
              {editing ? <CheckIcon fontSize="small" /> : <SendIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      </div>
      <EmojiPicker anchor={emojiAt} onClose={() => setEmojiAt(null)} onPick={(emoji) => insert(emoji)} />
    </Bar>
  )
}
