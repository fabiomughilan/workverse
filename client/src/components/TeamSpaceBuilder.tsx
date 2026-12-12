import React, { useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import {
  CHAIR_DIRS,
  TEAM_HEIGHT,
  TEAM_WIDTH,
  buildPalette,
  spriteFor,
  spriteStyle,
  starterLayout,
  type ChairDir,
  type LayoutItem,
  type PaletteEntry,
  type TeamLayout,
  type TiledMap,
  type Sprite,
} from '../maps/teamLayout'
import { quiver } from '../theme/quiver'

interface Props {
  teamId: string
  teamName: string
  onClose: () => void
}

// Each tile is drawn at this scale on the grid, so the game's 32px art fits the editor.
const SCALE = 0.75
const CELL = 32 * SCALE
const THUMB_SCALE = 0.8

const CATEGORIES: { title: string; match: (e: PaletteEntry) => boolean }[] = [
  { title: 'Floor', match: (e) => e.kind === 'floor' },
  { title: 'Walls', match: (e) => e.kind === 'wall' },
  { title: 'Furniture', match: (e) => e.layer === 'ObjectsOnCollide' },
  { title: 'Decor', match: (e) => e.layer === 'Objects' },
  { title: 'Chairs', match: (e) => e.layer === 'Chair' },
  { title: 'Computers', match: (e) => e.layer === 'Computer' },
  { title: 'Whiteboards', match: (e) => e.layer === 'Whiteboard' },
  { title: 'Vending machine', match: (e) => e.layer === 'VendingMachine' },
]

// What the palette has selected: a tile, erase, or the spawn point.
type Selection = PaletteEntry | 'erase' | 'spawn'

export default function TeamSpaceBuilder({ teamId, teamName, onClose }: Props) {
  const [base, setBase] = useState<TiledMap | null>(null)
  const [layout, setLayout] = useState<TeamLayout | null>(null)
  const [selected, setSelected] = useState<Selection | null>(null)
  const [chairDir, setChairDir] = useState<ChairDir>('down')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const painting = useRef(false)
  const lastPainted = useRef(-1)

  const palette = useMemo(() => (base ? buildPalette(base) : []), [base])
  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network

  // The game's own office map supplies every tile the builder offers.
  useEffect(() => {
    fetch('assets/map/map.json')
      .then((r) => r.json())
      .then((json: TiledMap) => setBase(json))
      .catch(() => setError('The tiles could not be loaded. Close this and try again.'))
  }, [])

  useEffect(() => {
    if (!base) return
    network()
      .getTeamLayout(teamId)
      .then((saved) => setLayout(saved ?? starterLayout(buildPalette(base))))
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Could not load the team space.')
        setLayout(starterLayout(buildPalette(base)))
      })
    // Load once for the team that is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, teamId])

  const spriteByGid = useMemo(() => {
    const cache = new Map<number, Sprite | null>()
    return (gid: number) => {
      if (!base) return null
      if (!cache.has(gid)) cache.set(gid, spriteFor(base, gid))
      return cache.get(gid) ?? null
    }
  }, [base])

  const itemAt = useMemo(() => {
    const map = new Map<number, LayoutItem>()
    layout?.items.forEach((item) => map.set(item.r * TEAM_WIDTH + item.c, item))
    return map
  }, [layout])

  // Put the selection on one cell. Items replace whatever was there.
  const apply = (index: number, sel: Selection) => {
    setLayout((prev) => {
      if (!prev) return prev
      const c = index % TEAM_WIDTH
      const r = Math.floor(index / TEAM_WIDTH)
      if (sel === 'spawn') {
        const onFloor = prev.ground[index] !== 0 && palette.find((p) => p.gid === prev.ground[index])?.kind === 'floor'
        if (!onFloor || itemAt.has(index)) {
          setError('The spawn point needs an empty floor tile.')
          return prev
        }
        return { ...prev, spawn: { c, r } }
      }
      if (sel === 'erase') {
        const ground = prev.ground.slice()
        ground[index] = 0
        return { ...prev, ground, items: prev.items.filter((i) => !(i.c === c && i.r === r)) }
      }
      if (sel.kind === 'item' && sel.layer && sel.layer !== undefined) {
        const item: LayoutItem = { c, r, layer: sel.layer, gid: sel.gid, ...(sel.layer === 'Chair' ? { dir: chairDir } : {}) }
        const items = prev.items.filter((i) => !(i.c === c && i.r === r))
        return { ...prev, items: [...items, item] }
      }
      const ground = prev.ground.slice()
      ground[index] = sel.gid
      return { ...prev, ground }
    })
  }

  const cellIndex = (el: Element | null): number => {
    const raw = el?.closest('[data-i]')?.getAttribute('data-i')
    return raw === null || raw === undefined ? -1 : Number(raw)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!selected || !layout) return
    const index = cellIndex(e.target as Element)
    if (index < 0) return
    // A press on an item starts a move when dragged. A plain click still applies the selection.
    if (itemAt.has(index) && selected !== 'erase') return
    painting.current = true
    lastPainted.current = index
    e.currentTarget.setPointerCapture(e.pointerId)
    apply(index, selected)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!painting.current || !selected) return
    const index = cellIndex(document.elementFromPoint(e.clientX, e.clientY))
    if (index < 0 || index === lastPainted.current) return
    lastPainted.current = index
    apply(index, selected)
  }

  const endPaint = () => {
    painting.current = false
    lastPainted.current = -1
  }

  // Drop a palette tile on a cell, or move an item from another cell.
  const onDrop = (e: React.DragEvent<HTMLElement>, index: number) => {
    e.preventDefault()
    const payload = e.dataTransfer.getData('text/plain')
    if (payload.startsWith('move:')) {
      const from = Number(payload.slice(5))
      setLayout((prev) => {
        if (!prev || from === index) return prev
        const moving = prev.items.find((i) => i.r * TEAM_WIDTH + i.c === from)
        if (!moving) return prev
        const c = index % TEAM_WIDTH
        const r = Math.floor(index / TEAM_WIDTH)
        const rest = prev.items.filter((i) => i.r * TEAM_WIDTH + i.c !== from && i.r * TEAM_WIDTH + i.c !== index)
        return { ...prev, items: [...rest, { ...moving, c, r }] }
      })
    } else if (payload.startsWith('pick:')) {
      const entry = palette.find((p) => p.key === payload.slice(5))
      if (entry) apply(index, entry)
    }
  }

  const save = async (useNow: boolean) => {
    if (!layout) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await network().setTeamLayout(teamId, layout)
      if (useNow) {
        await network().setTeamMap(teamId, 'team')
        setMessage('Saved. The office uses the team space once everyone has left the current room.')
      } else {
        setMessage('Layout saved. Choose Team space in Office map to use it.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The layout could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    if (!base || !window.confirm('Start the team space again from the starter room? Unsaved changes are lost.')) return
    setLayout(starterLayout(palette))
    setMessage('Started again from the starter room.')
  }

  const selectedKey = selected === null ? null : selected === 'erase' || selected === 'spawn' ? selected : selected.key

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="lg" aria-labelledby="team-space-title">
      <DialogTitle id="team-space-title">{teamName}: team space</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}
        {!layout || !base ? (
          <Loading>Loading the tiles…</Loading>
        ) : (
          <Workspace>
            <Palette aria-label="Tiles">
              {CATEGORIES.map((cat) => {
                const entries = palette.filter(cat.match)
                if (entries.length === 0) return null
                return (
                  <section key={cat.title}>
                    <h3>{cat.title}</h3>
                    <Thumbs>
                      {entries.map((entry) => (
                        <Thumb
                          key={entry.key}
                          type="button"
                          draggable
                          title={entry.label}
                          aria-label={entry.label}
                          aria-pressed={selectedKey === entry.key}
                          $active={selectedKey === entry.key}
                          onClick={() => setSelected(entry)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', `pick:${entry.key}`)
                            e.dataTransfer.effectAllowed = 'copy'
                            setSelected(entry)
                          }}
                        >
                          <span style={spriteStyle(entry.sprite, THUMB_SCALE)} aria-hidden="true" />
                        </Thumb>
                      ))}
                    </Thumbs>
                    {cat.title === 'Chairs' && selectedKey !== null && palette.find((p) => p.key === selectedKey)?.layer === 'Chair' && (
                      <DirRow>
                        {CHAIR_DIRS.map((d) => (
                          <DirButton key={d} type="button" $active={chairDir === d} aria-pressed={chairDir === d} onClick={() => setChairDir(d)}>
                            {d}
                          </DirButton>
                        ))}
                      </DirRow>
                    )}
                  </section>
                )
              })}
              <section>
                <h3>Tools</h3>
                <Tools>
                  <ToolButton type="button" $active={selectedKey === 'erase'} aria-pressed={selectedKey === 'erase'} onClick={() => setSelected('erase')}>
                    Erase
                  </ToolButton>
                  <ToolButton type="button" $active={selectedKey === 'spawn'} aria-pressed={selectedKey === 'spawn'} onClick={() => setSelected('spawn')}>
                    Spawn point
                  </ToolButton>
                </Tools>
              </section>
            </Palette>

            <GridWrap>
              <GridScroll>
                <Grid
                  role="grid"
                  aria-label="Team space floor"
                  style={{ gridTemplateColumns: `repeat(${TEAM_WIDTH}, ${CELL}px)` }}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={endPaint}
                  onPointerCancel={endPaint}
                  onDragOver={(e) => e.preventDefault()}
                >
                  {layout.ground.map((gid, i) => {
                    const c = i % TEAM_WIDTH
                    const r = Math.floor(i / TEAM_WIDTH)
                    const groundSprite = gid === 0 ? null : spriteByGid(gid)
                    const item = itemAt.get(i)
                    const itemSprite = item ? spriteByGid(item.gid) : null
                    const isSpawn = layout.spawn.c === c && layout.spawn.r === r
                    return (
                      <Cell
                        key={i}
                        type="button"
                        role="gridcell"
                        data-i={i}
                        aria-label={`Row ${r + 1}, column ${c + 1}${item ? `, ${item.layer}` : ''}${isSpawn ? ', spawn point' : ''}`}
                        $outside={gid === 0}
                        draggable={!!item}
                        style={groundSprite ? spriteStyle(groundSprite, SCALE) : undefined}
                        onDragStart={(e) => {
                          if (!item) return
                          e.dataTransfer.setData('text/plain', `move:${i}`)
                          e.dataTransfer.effectAllowed = 'move'
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => onDrop(e, i)}
                        onClick={() => selected && !busy && apply(i, selected)}
                      >
                        {item && itemSprite && <ItemSprite style={spriteStyle(itemSprite, SCALE)} aria-hidden="true" />}
                        {isSpawn && <SpawnDot aria-hidden="true" />}
                      </Cell>
                    )
                  })}
                </Grid>
              </GridScroll>
              <Hint>
                Pick a tile, then press and drag across the grid. Drag a furniture tile to move it. The yellow dot is where people appear.
              </Hint>
            </GridWrap>
          </Workspace>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={reset} color="inherit" disabled={!layout || busy}>Start again</Button>
        <span style={{ flex: 1 }} />
        <Button onClick={onClose} color="inherit">Close</Button>
        <Button onClick={() => save(false)} color="secondary" variant="outlined" disabled={!layout || busy}>Save layout</Button>
        <Button onClick={() => save(true)} color="secondary" variant="contained" disabled={!layout || busy}>Save and use</Button>
      </DialogActions>
    </Dialog>
  )
}

const Loading = styled.p`
  margin: 0;
  color: ${quiver.mutedForeground};
`

const Workspace = styled.div`
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 230px) minmax(0, 1fr);
  align-items: start;
  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Palette = styled.div`
  max-height: 68vh;
  overflow-y: auto;
  padding-right: 6px;
  @media (max-width: 860px) {
    max-height: 30vh;
  }
  h3 {
    margin: 12px 0 6px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: ${quiver.mutedForeground};
  }
  section:first-child h3 {
    margin-top: 0;
  }
`

const Thumbs = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, 44px);
  gap: 6px;
`

const Thumb = styled.button<{ $active: boolean }>`
  width: 44px;
  height: 44px;
  padding: 0;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.5)' : quiver.border)};
  background: ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.03)')};
  cursor: grab;
  &:focus-visible {
    outline: 2px solid ${quiver.foreground};
    outline-offset: 2px;
  }
`

const DirRow = styled.div`
  display: flex;
  gap: 4px;
  margin-top: 8px;
  flex-wrap: wrap;
`

const DirButton = styled.button<{ $active: boolean }>`
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.5)' : quiver.border)};
  background: ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.12)' : 'transparent')};
  color: ${quiver.foreground};
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
`

const Tools = styled.div`
  display: grid;
  gap: 6px;
`

const ToolButton = styled.button<{ $active: boolean }>`
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 10px;
  border: 1px solid ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.5)' : quiver.border)};
  background: ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.1)' : 'transparent')};
  color: ${quiver.foreground};
  font: inherit;
  font-size: 0.85rem;
  text-align: left;
  cursor: pointer;
`

const GridWrap = styled.div`
  min-width: 0;
`

const GridScroll = styled.div`
  overflow: auto;
  max-height: 68vh;
  max-width: 100%;
  border: 1px solid ${quiver.border};
  border-radius: 12px;
  background: #0a0a0a;
  touch-action: none;
`

const Grid = styled.div`
  display: inline-grid;
  user-select: none;
  touch-action: none;
`

const Cell = styled.button<{ $outside: boolean }>`
  position: relative;
  width: ${CELL}px;
  height: ${CELL}px;
  padding: 0;
  border: 0;
  background: ${(p) => (p.$outside ? '#0a0a0a' : undefined)};
  cursor: crosshair;
  &:focus-visible {
    outline: 2px solid ${quiver.foreground};
    outline-offset: -2px;
  }
`

// Pictures do not take clicks: the cell under the pointer does, even where a tall item overhangs it.
const ItemSprite = styled.div`
  position: absolute;
  left: 0;
  bottom: 0;
  z-index: 1;
  pointer-events: none;
`

const SpawnDot = styled.span`
  position: absolute;
  left: 50%;
  top: 50%;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  border-radius: 50%;
  background: #facc15;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.6);
  z-index: 2;
  pointer-events: none;
`

const Hint = styled.p`
  margin: 8px 0 0;
  font-size: 0.8rem;
  color: ${quiver.mutedForeground};
`
