import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import SearchIcon from '@mui/icons-material/Search'

import { phaserEvents, Event } from '../events/EventCenter'
import { placeName } from '../scenes/MeetingZones'
import { PlayerStatus, STATUS_CONFIG } from '../../../types/PlayerStatus'
import { gameScene, Person, useGameKeysOff, usePeople } from '../utils/people'
import { noteLabel } from '../utils/status'
import PersonActions from './PersonActions'
import PersonSummary from './PersonSummary'

const Shade = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 12vh 16px 16px;
  background: rgba(0, 0, 0, 0.45);
`

const Panel = styled.div`
  width: 480px;
  max-width: 100%;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #141414;
  color: #fafafa;
  border: 1px solid #262626;
  border-radius: 14px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
`

const Field = styled.label`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  border-bottom: 1px solid #262626;
  color: #a3a3a3;

  input {
    flex: 1;
    min-width: 0;
    padding: 16px 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: #fafafa;
    font: inherit;
    font-size: 16px;
  }
  input::placeholder {
    color: #a3a3a3;
  }
`

const List = styled.ul`
  flex: 1;
  margin: 0;
  padding: 8px;
  overflow-y: auto;
  list-style: none;

  li {
    padding: 8px 10px;
    border-radius: 10px;
    cursor: pointer;
  }
  li[aria-selected='true'] {
    background: #1f1f1f;
  }
  .actions {
    margin: 10px 0 4px 46px;
  }
`

const Note = styled.div`
  padding: 24px 16px;
  text-align: center;
  font-size: 14px;
  color: #a3a3a3;
`

const Hint = styled.div`
  padding: 10px 16px;
  border-top: 1px solid #262626;
  font-size: 12px;
  color: #a3a3a3;
`

function whereIs(person: Person): string {
  const { network } = gameScene()
  const at = network.getRosterPlayer(person.id)
  return at ? placeName(network.roomMapId ?? '', at.x, at.y) : ''
}

// Ctrl+K: find someone in the office by name, job, status or place, then go to them.
export default function PeopleSearch() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      e.preventDefault()
      if (!e.repeat) setOpen((now) => !now)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    phaserEvents.on(Event.OPEN_PEOPLE_SEARCH, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      phaserEvents.off(Event.OPEN_PEOPLE_SEARCH, onOpen)
    }
  }, [])

  return open ? <SearchPanel onClose={() => setOpen(false)} /> : null
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [, setTick] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const people = usePeople()
  useGameKeysOff(true)

  // People keep walking while the list is open, so their place is read again every second.
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  const q = query.trim().toLowerCase()
  const rows = people
    .map((person) => ({ person, place: whereIs(person) }))
    .filter(({ person, place }) =>
      [person.name, person.jobTitle, STATUS_CONFIG[person.status].label, noteLabel(person.note), place].some((v) =>
        v.toLowerCase().includes(q)
      )
    )
  // Selection follows the person, not the row, so it stays put when the list changes.
  const index = Math.max(0, rows.findIndex((r) => r.person.id === selectedId))
  const selected = rows[index]?.person

  useEffect(() => {
    listRef.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index])

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Closing turns the game keys back on, and the game would then act on this same key press.
    if (e.key === 'Escape' || e.key === 'Enter') e.stopPropagation()
    if (e.key === 'Escape') {
      onClose()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!rows.length) return
      const step = e.key === 'ArrowDown' ? 1 : rows.length - 1
      setSelectedId(rows[(index + step) % rows.length].person.id)
    } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
      if (!selected || selected.status === PlayerStatus.DND) return
      gameScene().walkToPlayer(selected.id)
      onClose()
    }
  }

  return (
    <Shade onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={onKeyDown}>
      <Panel role="dialog" aria-modal="true" aria-label="Find people">
        <Field>
          <SearchIcon fontSize="small" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedId(null)
            }}
            placeholder="Search by name, job, status or place"
            aria-label="Find people"
            autoComplete="off"
          />
        </Field>
        {rows.length > 0 ? (
          <List ref={listRef} role="listbox" aria-label="People in the office">
            {rows.map(({ person, place }) => (
              <li
                key={person.id}
                role="option"
                aria-selected={person === selected}
                onClick={() => setSelectedId(person.id)}
              >
                <PersonSummary person={person} place={place} />
                {person === selected && (
                  <div className="actions">
                    <PersonActions person={person} onDone={onClose} />
                  </div>
                )}
              </li>
            ))}
          </List>
        ) : (
          <Note>{people.length ? `Nobody here matches “${query.trim()}”.` : 'Nobody else is in the office right now.'}</Note>
        )}
        <Hint>↑ ↓ to choose · Enter to walk over · Esc to close</Hint>
      </Panel>
    </Shade>
  )
}
