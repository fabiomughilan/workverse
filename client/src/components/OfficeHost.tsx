import React, { ReactNode, useEffect, useRef } from 'react'
import styled from 'styled-components'
import phaserGame from '../PhaserGame'
import { quiver } from '../theme/quiver'

// The office pane: the Phaser canvas and the in-game overlays live inside it.
// `transform` makes position: fixed descendants (overlays, video tiles, controls)
// position against this pane instead of the whole window.
const Host = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  /* The workspace around it is light. The game's panels are dark and expect light text. */
  background: ${quiver.background};
  color: ${quiver.foreground};
  font-family: ${quiver.font};
  line-height: normal;
  transform: translateZ(0);
`

// Elements the game draws outside React. They move into the pane while it is mounted
// and go back to the page body when it unmounts, so the game keeps running either way.
const GAME_ELEMENTS = ['#phaser-container', '.video-grid']

export default function OfficeHost({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const moved = GAME_ELEMENTS.map((selector) => document.querySelector<HTMLElement>(selector)).filter(
      (el): el is HTMLElement => el !== null
    )
    const homes = moved.map((el) => ({ el, parent: el.parentElement }))

    // Put the game first, so the overlays React renders stay above the canvas.
    for (const el of [...moved].reverse()) {
      host.insertBefore(el, host.firstChild)
    }

    const observer = new ResizeObserver(() => phaserGame.scale.refresh())
    observer.observe(host)
    phaserGame.scale.refresh()

    return () => {
      observer.disconnect()
      for (const { el, parent } of homes) {
        parent?.appendChild(el)
      }
      phaserGame.scale.refresh()
    }
  }, [])

  return <Host ref={hostRef}>{children}</Host>
}
