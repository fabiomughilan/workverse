import React, { useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import ChairIcon from '@mui/icons-material/ChairOutlined'
import DashboardIcon from '@mui/icons-material/DashboardOutlined'
import DeskIcon from '@mui/icons-material/DeskOutlined'
import DevicesIcon from '@mui/icons-material/LocalCafeOutlined'
import FlowerIcon from '@mui/icons-material/LocalFloristOutlined'
import GameIcon from '@mui/icons-material/SportsEsportsOutlined'
import ImageIcon from '@mui/icons-material/ImageOutlined'
import LeftIcon from '@mui/icons-material/ChevronLeft'
import MenuOpenIcon from '@mui/icons-material/MenuOpen'
import ParkIcon from '@mui/icons-material/ParkOutlined'
import RightIcon from '@mui/icons-material/ChevronRight'
import RugIcon from '@mui/icons-material/TextureOutlined'
import SearchIcon from '@mui/icons-material/Search'
import StorageIcon from '@mui/icons-material/Inventory2Outlined'
import TableIcon from '@mui/icons-material/TableBarOutlined'

import { Category, FRAMES, KINDS, Looks, partsOf, sizeOf } from '../../studio/catalog'
import { TILE, buildOffice } from '../../studio/layout'
import { PRESETS, Preset, addPreset, emptyLayout } from '../../studio/presets'
import { drawSprite, groundCanvas } from '../../studio/render'
import { quiver } from '../../theme/quiver'

// What is picked in the panel and follows the pointer over the office.
export type Picked = { preset: Preset } | { looks: Looks }

type Tab = 'rooms' | Category
const TABS: { id: Tab; name: string; icon: React.ReactNode }[] = [
  { id: 'rooms', name: 'Rooms and areas', icon: <DashboardIcon /> },
  { id: 'desks', name: 'Desks', icon: <DeskIcon /> },
  { id: 'seats', name: 'Seats', icon: <ChairIcon /> },
  { id: 'tables', name: 'Tables', icon: <TableIcon /> },
  { id: 'plants', name: 'Plants', icon: <FlowerIcon /> },
  { id: 'nature', name: 'Outdoors', icon: <ParkIcon /> },
  { id: 'walls', name: 'On the wall', icon: <ImageIcon /> },
  { id: 'rugs', name: 'Rugs', icon: <RugIcon /> },
  { id: 'storage', name: 'Storage', icon: <StorageIcon /> },
  { id: 'tech', name: 'Kitchen and tech', icon: <DevicesIcon /> },
  { id: 'decor', name: 'Fun and decor', icon: <GameIcon /> },
]

// A piece of an office drawn on its own, floor and walls included.
export function presetCanvas(preset: Preset, atlas: HTMLImageElement) {
  const { layout } = addPreset(emptyLayout(), preset, 0, 0)
  const office = buildOffice(layout)
  const extent = { cols: preset.w, rows: preset.h }
  // Without a room, only the objects are drawn, so the lawn does not come along.
  const canvas = preset.rooms.length ? groundCanvas(office.grid, extent) : document.createElement('canvas')
  if (!preset.rooms.length) {
    canvas.width = extent.cols * TILE
    canvas.height = extent.rows * TILE
  }
  const ctx = canvas.getContext('2d')!
  for (const s of office.sprites) drawSprite(ctx, atlas, s)
  return canvas
}

function PresetPicture({ preset, atlas }: { preset: Preset; atlas: HTMLImageElement }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const full = presetCanvas(preset, atlas)
    // Twice the shown size, so it stays sharp on dense screens.
    const k = Math.min(1, 236 / full.width, 160 / full.height)
    canvas.width = Math.round(full.width * k)
    canvas.height = Math.round(full.height * k)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(full, 0, 0, canvas.width, canvas.height)
    canvas.style.width = `${canvas.width / 2}px`
  }, [preset, atlas])
  return <canvas ref={ref} aria-hidden />
}

export function ObjectPicture({ looks, atlas, max = 72 }: { looks: Looks; atlas: HTMLImageElement; max?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const { w, h } = sizeOf(looks)
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    for (const p of partsOf(looks)) {
      const [x, y, pw, ph] = FRAMES[p.frame]
      ctx.drawImage(atlas, x, y, pw, ph, p.dx, p.dy, pw, ph)
    }
    canvas.style.width = `${Math.round(w * Math.min(1, max / h, (max * 1.4) / w))}px`
  }, [looks, atlas, max])
  return <canvas ref={ref} aria-hidden style={{ imageRendering: 'pixelated' }} />
}

interface Props {
  atlas: HTMLImageElement
  picked: Picked | null
  used: number
  // `now` means it was chosen with the keyboard, so it goes straight into the middle of the view.
  onPick: (picked: Picked, now: boolean) => void
  onCollapse: () => void
}

// Objects with a word that starts with the search come first, so "bin" finds the bin before a cabinet.
const find = (words: string[]) => {
  const found = KINDS.map((kind) => ({ kind, text: ` ${kind.name} ${kind.search ?? ''} ${kind.category}`.toLowerCase() })).filter(({ text }) => words.every((w) => text.includes(w)))
  const starts = (text: string) => words.every((w) => text.includes(` ${w}`))
  return [...found.filter((f) => starts(f.text)), ...found.filter((f) => !starts(f.text))].map((f) => f.kind)
}

export default function StudioPanel({ atlas, picked, used, onPick, onCollapse }: Props) {
  const [tab, setTab] = useState<Tab>('rooms')
  const [query, setQuery] = useState('')
  const tabs = useRef<HTMLDivElement>(null)

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const searching = words.length > 0
  const presets = searching ? PRESETS.filter((p) => words.every((w) => p.name.toLowerCase().includes(w))) : tab === 'rooms' ? PRESETS : []
  const kinds = searching ? find(words) : KINDS.filter((k) => k.category === tab)
  const looksOf = useMemo(() => new Map(KINDS.map((k) => [k.id, { k: k.id }])), [])

  const card = (key: string, name: string, item: Picked, active: boolean, picture: React.ReactNode) => (
    <Card
      key={key}
      type="button"
      $active={active}
      aria-pressed={active}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        // The office must see the pointer when a card is dragged onto it.
        ;(e.target as Element).releasePointerCapture?.(e.pointerId)
        onPick(item, false)
      }}
      // A click from the keyboard has no pointer behind it.
      onClick={(e) => e.detail === 0 && onPick(item, true)}
    >
      <Picture>{picture}</Picture>
      <span>{name}</span>
    </Card>
  )

  const scroll = (by: number) => tabs.current?.scrollBy({ left: by, behavior: 'smooth' })

  return (
    <Panel aria-label="Things to add">
      <Head>
        <h2>Studio</h2>
        <IconButton type="button" onClick={onCollapse} aria-label="Hide the panel" title="Hide the panel">
          <MenuOpenIcon />
        </IconButton>
      </Head>
      <Search>
        <SearchIcon fontSize="small" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for objects" aria-label="Search for objects" />
      </Search>
      <TabRow>
        <IconButton type="button" onClick={() => scroll(-160)} aria-label="Earlier categories" tabIndex={-1}><LeftIcon /></IconButton>
        <Tabs ref={tabs}>
          {TABS.map((t) => (
            <TabButton
              key={t.id}
              type="button"
              title={t.name}
              aria-label={t.name}
              aria-pressed={!searching && tab === t.id}
              $active={!searching && tab === t.id}
              onClick={(e) => {
                setTab(t.id)
                setQuery('')
                e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
              }}
            >
              {t.icon}
            </TabButton>
          ))}
        </Tabs>
        <IconButton type="button" onClick={() => scroll(160)} aria-label="More categories" tabIndex={-1}><RightIcon /></IconButton>
      </TabRow>
      <Title>{searching ? 'Search results' : TABS.find((t) => t.id === tab)!.name}</Title>
      <Cards>
        {presets.map((p) =>
          card(p.id, p.name, { preset: p }, !!picked && 'preset' in picked && picked.preset === p, <PresetPicture preset={p} atlas={atlas} />)
        )}
        {kinds.map((k) =>
          card(k.id, k.name, { looks: looksOf.get(k.id)! }, !!picked && 'looks' in picked && picked.looks.k === k.id, <ObjectPicture looks={looksOf.get(k.id)!} atlas={atlas} />)
        )}
        {presets.length + kinds.length === 0 && (
          <Empty>
            Nothing is called “{query}”.
            <button type="button" onClick={() => setQuery('')}>Clear search</button>
          </Empty>
        )}
      </Cards>
      <Used $full={used >= 1}>
        <span>Objects used: {Math.min(100, Math.ceil(used * 100))}%</span>
        <i><b style={{ width: `${Math.min(100, used * 100)}%` }} /></i>
      </Used>
    </Panel>
  )
}

export const IconButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${quiver.mutedForeground};
  cursor: pointer;
  svg {
    width: 20px;
    height: 20px;
  }
  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.08);
    color: ${quiver.foreground};
  }
  &:disabled {
    opacity: 0.35;
    cursor: default;
  }
  &:focus-visible {
    outline: 2px solid ${quiver.ring};
    outline-offset: -2px;
  }
`

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  width: 288px;
  max-width: calc(100vw - 48px);
  height: 100%;
  background: ${quiver.card};
  border-right: 1px solid ${quiver.border};
  color: ${quiver.foreground};
  user-select: none;
`

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 12px 8px 16px;
  h2 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
  }
`

const Search = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 16px;
  padding: 0 10px;
  height: 36px;
  border: 1px solid ${quiver.input};
  border-radius: 10px;
  color: ${quiver.mutedForeground};
  &:focus-within {
    border-color: ${quiver.brand};
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: ${quiver.foreground};
    font: inherit;
    font-size: 0.875rem;
  }
  input::placeholder {
    color: ${quiver.mutedForeground};
  }
`

const TabRow = styled.div`
  display: flex;
  align-items: center;
  padding: 10px 4px 6px;
`

const Tabs = styled.div`
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`

const TabButton = styled(IconButton)<{ $active: boolean }>`
  width: 38px;
  height: 36px;
  background: ${(p) => (p.$active ? quiver.brandSoft : 'transparent')};
  color: ${(p) => (p.$active ? quiver.foreground : quiver.mutedForeground)};
`

const Title = styled.h3`
  margin: 4px 16px 8px;
  font-size: 0.8rem;
  font-weight: 500;
  color: ${quiver.mutedForeground};
`

const Cards = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-auto-rows: max-content;
  gap: 8px;
  padding: 0 16px 16px;
`

const Card = styled.button<{ $active: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 6px 6px 8px;
  border: 1px solid ${(p) => (p.$active ? quiver.brand : 'transparent')};
  border-radius: 12px;
  background: ${(p) => (p.$active ? quiver.brandSoft : 'transparent')};
  color: ${quiver.foreground};
  font: inherit;
  font-size: 0.8rem;
  text-align: center;
  cursor: grab;
  touch-action: pan-y;
  &:hover {
    background: ${(p) => (p.$active ? quiver.brandSoft : 'rgba(255, 255, 255, 0.06)')};
  }
  &:focus-visible {
    outline: 2px solid ${quiver.ring};
    outline-offset: 1px;
  }
`

// The furniture has dark outlines, so it is shown on a light floor.
const Picture = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 92px;
  overflow: hidden;
  border-radius: 8px;
  background: #d9eed9;
  pointer-events: none;
`

const Empty = styled.p`
  grid-column: 1 / -1;
  margin: 24px 0;
  text-align: center;
  font-size: 0.875rem;
  color: ${quiver.mutedForeground};
  button {
    display: block;
    margin: 12px auto 0;
    padding: 8px 14px;
    border: 1px solid ${quiver.border};
    border-radius: 10px;
    background: transparent;
    color: ${quiver.foreground};
    font: inherit;
    cursor: pointer;
  }
`

const Used = styled.div<{ $full: boolean }>`
  padding: 10px 16px 14px;
  border-top: 1px solid ${quiver.border};
  font-size: 0.78rem;
  color: ${quiver.mutedForeground};
  i {
    display: block;
    height: 4px;
    margin-top: 6px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }
  b {
    display: block;
    height: 100%;
    background: ${(p) => (p.$full ? quiver.destructive : quiver.brand)};
  }
`
