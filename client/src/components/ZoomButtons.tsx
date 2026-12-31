import React from 'react'
import styled from 'styled-components'
import AddIcon from '@mui/icons-material/Add'
import RemoveIcon from '@mui/icons-material/Remove'

import { useAppSelector } from '../hooks'
import { gameScene } from '../utils/people'
import { ZOOM_LEVELS } from '../utils/zoom'

// In the corner beside the bar. Phones have no room for it, and two fingers do the same there.
const Buttons = styled.div`
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 90;
  display: grid;
  padding: 4px;
  border-radius: 14px;
  background: #1c1c1e;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 24px rgba(0, 0, 0, 0.28);

  button {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: #fafafa;
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    background: #333336;
  }

  button:focus-visible {
    outline: 2px solid #fafafa;
  }

  button:disabled {
    color: #6b6b70;
    cursor: default;
  }

  @media (max-width: 760px) {
    display: none;
  }
`

export default function ZoomButtons() {
  const zoom = useAppSelector((s) => s.user.officeZoom)

  const change = (step: 1 | -1) => (e: React.MouseEvent<HTMLButtonElement>) => {
    gameScene().zoomBy(step)
    // A clicked button lets go of the keyboard, so Enter and Space go back to the game.
    if (e.detail > 0) e.currentTarget.blur()
  }

  return (
    <Buttons role="group" aria-label="Zoom">
      <button type="button" aria-label="Zoom in" title="Zoom in (+)" disabled={zoom === ZOOM_LEVELS[ZOOM_LEVELS.length - 1]} onClick={change(1)}>
        <AddIcon fontSize="small" />
      </button>
      <button type="button" aria-label="Zoom out" title="Zoom out (-)" disabled={zoom === ZOOM_LEVELS[0]} onClick={change(-1)}>
        <RemoveIcon fontSize="small" />
      </button>
    </Buttons>
  )
}
