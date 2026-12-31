import React from 'react'
import styled from 'styled-components'

import { useAppSelector } from '../hooks'
import { gameScene } from '../utils/people'

// In the top right corner, under the button that shows who is here.
const Hints = styled.div<{ $beside: boolean }>`
  position: fixed;
  top: 64px;
  right: ${(p) => (p.$beside ? 276 : 16)}px;
  z-index: 90;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;

  button {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 0 14px 0 8px;
    border: none;
    border-radius: 12px;
    background: #1c1c1e;
    color: #fafafa;
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 24px rgba(0, 0, 0, 0.28);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  button:hover {
    background: #333336;
  }

  button:focus-visible {
    outline: 2px solid #fafafa;
    outline-offset: 2px;
  }

  kbd {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border: 1px solid #4a4a4e;
    border-radius: 7px;
    background: #2a2a2d;
    color: #c4c4c8;
    font: inherit;
    font-size: 13px;
  }

  /* The videos of a call are in this corner too, 160px wide. */
  body:has(.video-grid > *) & {
    right: ${(p) => (p.$beside ? 276 : 184)}px;
  }

  /* No keyboard, so only the button. */
  @media (hover: none) {
    kbd {
      display: none;
    }

    button {
      padding: 0 14px;
    }
  }
`

// The keys that do something where I am, for example "E Stand up". A click or tap does the same.
export default function KeyHints({ besidePanel }: { besidePanel: boolean }) {
  const { e, r } = useAppSelector((s) => s.hint)
  if (!e && !r) return null

  const hint = (key: 'E' | 'R', label: string) => (
    <button
      type="button"
      aria-keyshortcuts={key}
      onClick={(event) => {
        gameScene().myPlayer.tapKey(key)
        // A clicked button lets go of the keyboard, so Enter and Space go back to the game.
        if (event.detail > 0) event.currentTarget.blur()
      }}
    >
      <kbd aria-hidden="true">{key}</kbd>
      {label}
    </button>
  )

  return (
    <Hints $beside={besidePanel}>
      {e && hint('E', e)}
      {r && hint('R', r)}
    </Hints>
  )
}
