import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'

import { phaserEvents, Event } from '../events/EventCenter'
import { gameScene, usePeople } from '../utils/people'
import PersonActions from './PersonActions'
import PersonSummary from './PersonSummary'

const CARD_WIDTH = 320
const CARD_HEIGHT = 140
const EDGE = 12

const Card = styled.div<{ $pinned: boolean }>`
  position: fixed;
  width: ${(p) => (p.$pinned ? `${CARD_WIDTH}px` : 'auto')};
  max-width: min(${CARD_WIDTH}px, calc(100% - ${EDGE * 2}px));
  box-sizing: border-box;
  padding: 12px 14px;
  background: #141414;
  border: 1px solid #262626;
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  z-index: 400;
  pointer-events: ${(p) => (p.$pinned ? 'auto' : 'none')};

  .actions {
    margin-top: 12px;
  }
`

interface Shown {
  id: string
  x: number
  y: number
  pinned: boolean
}

// Pointing at someone shows who they are. Clicking them keeps the card open with things to do.
export default function PlayerCard() {
  const [shown, setShown] = useState<Shown | null>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cardRef = useRef<HTMLDivElement>(null)
  const person = usePeople().find((p) => p.id === shown?.id)
  const pinned = !!shown?.pinned

  useEffect(() => {
    const hover = (id: string, x: number, y: number) => {
      clearTimeout(hideTimer.current)
      setShown((now) => (now?.pinned ? now : { id, x, y, pinned: false }))
    }
    const unhover = () => {
      clearTimeout(hideTimer.current)
      hideTimer.current = setTimeout(() => setShown((now) => (now?.pinned ? now : null)), 200)
    }
    const pin = (id: string, x: number, y: number) => setShown({ id, x, y, pinned: true })
    const unpin = () => setShown((now) => (now?.pinned ? null : now))
    phaserEvents.on(Event.SHOW_PLAYER_CARD, hover)
    phaserEvents.on(Event.HIDE_PLAYER_CARD, unhover)
    phaserEvents.on(Event.PIN_PLAYER_CARD, pin)
    phaserEvents.on(Event.UNPIN_PLAYER_CARD, unpin)
    return () => {
      clearTimeout(hideTimer.current)
      phaserEvents.off(Event.SHOW_PLAYER_CARD, hover)
      phaserEvents.off(Event.HIDE_PLAYER_CARD, unhover)
      phaserEvents.off(Event.PIN_PLAYER_CARD, pin)
      phaserEvents.off(Event.UNPIN_PLAYER_CARD, unpin)
    }
  }, [])

  useEffect(() => {
    if (!pinned) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShown(null)
    // The game reports its own clicks, so this only handles clicks on the rest of the page.
    const onDown = (e: MouseEvent) => {
      const el = e.target as HTMLElement
      if (el.tagName !== 'CANVAS' && !cardRef.current?.contains(el)) setShown(null)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown)
    }
  }, [pinned])

  if (!shown || !person) return null

  // Keep the whole card inside the office pane: beside the pointer, and above it when there is room.
  const { width } = gameScene().scale
  const left = Math.max(EDGE, Math.min(shown.x + 16, width - CARD_WIDTH - EDGE))
  const position =
    shown.y > CARD_HEIGHT + 32
      ? { left, top: shown.y - 20, transform: 'translateY(-100%)' }
      : { left, top: shown.y + 28 }

  return (
    <Card
      ref={cardRef}
      $pinned={pinned}
      style={position}
      role={pinned ? 'dialog' : undefined}
      aria-label={pinned ? person.name : undefined}
    >
      <PersonSummary person={person} />
      {pinned && (
        <div className="actions">
          <PersonActions person={person} onDone={() => setShown(null)} />
        </div>
      )}
    </Card>
  )
}
