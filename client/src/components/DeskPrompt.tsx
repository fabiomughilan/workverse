import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import { ClaimDeskIcon } from '../icons'

import phaserGame from '../PhaserGame'
import { useAppSelector } from '../hooks'
import { gameScene } from '../utils/people'

const GAP = 8
// Keeps it on screen when the desk is at the edge.
const MARGIN = 8
// After a claim it says so for a moment. That also catches the second click of a double click, which
// would otherwise land on the floor behind and walk away.
const CLAIMED_MS = 2000

const Prompt = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  z-index: 80;
  padding: 4px;
  border-radius: 999px;
  background: #1c1c1e;
  color: #fafafa;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 24px rgba(0, 0, 0, 0.28);
  font-size: 14px;
  white-space: nowrap;

  /* Clicks go through to the seats behind it, except on the button. */
  pointer-events: none;
  user-select: none;

  &.claimed {
    pointer-events: auto;
  }

  span {
    display: block;
    padding: 6px 12px;
  }

  button {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 12px 0 8px;
    border: none;
    border-radius: 999px;
    background: #ffe27a;
    color: #2b2200;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    pointer-events: auto;
  }

  button:hover {
    background: #ffd84d;
  }

  button:focus-visible {
    outline: 2px solid #fafafa;
    outline-offset: 2px;
  }

  @media (max-width: 760px) {
    button {
      min-height: 40px;
    }
  }
`

// Over my head while I sit at a desk that is not mine: claim it, or see whose it is.
export default function DeskPrompt() {
  const { owners, seat, myDesk } = useAppSelector((s) => s.desk)
  const ref = useRef<HTMLDivElement>(null)
  const [claimed, setClaimed] = useState<string | null>(null)
  const isMine = seat === myDesk
  const shown = !!owners && !!seat && (!isMine || seat === claimed)

  useEffect(() => {
    if (!claimed) return
    const timer = setTimeout(() => setClaimed(null), CLAIMED_MS)
    return () => clearTimeout(timer)
  }, [claimed])

  // The office moves under the prompt when it zooms or the window changes, so it follows each frame.
  useEffect(() => {
    if (!shown) return
    const follow = () => {
      const el = ref.current
      if (!el) return
      const { x, y } = gameScene().overMyHead()
      const half = el.offsetWidth / 2
      const left = Math.max(MARGIN + half, Math.min(el.parentElement!.clientWidth - MARGIN - half, x))
      const top = Math.max(MARGIN, y - GAP - el.offsetHeight)
      el.style.transform = `translate(${Math.round(left - half)}px, ${Math.round(top)}px)`
    }
    follow()
    phaserGame.events.on('postrender', follow)
    return () => {
      phaserGame.events.off('postrender', follow)
    }
  }, [shown])

  if (!shown) return null

  const claim = (e: React.MouseEvent<HTMLButtonElement>) => {
    gameScene().network.claimDesk(seat)
    setClaimed(seat)
    // A clicked button lets go of the keyboard, so Enter and Space go back to the game.
    if (e.detail > 0) e.currentTarget.blur()
  }
  const owner = owners[seat]

  return (
    <Prompt ref={ref} role="group" aria-label="This desk" className={claimed === seat ? 'claimed' : undefined}>
      {owner ? (
        <span>{isMine ? 'Your desk' : `${owner.name}’s desk`}</span>
      ) : (
        <button type="button" onClick={claim}>
          <ClaimDeskIcon fontSize="small" weight="fill" />
          {myDesk ? 'Move my desk here' : 'Claim desk'}
        </button>
      )}
    </Prompt>
  )
}
