import React, { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import styled from 'styled-components'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Button from '@mui/material/Button'
import AddIcon from '@mui/icons-material/Add'
import BuildIcon from '@mui/icons-material/ConstructionOutlined'
import CloseIcon from '@mui/icons-material/Close'
import CopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import DoorIcon from '@mui/icons-material/MeetingRoomOutlined'
import DownIcon from '@mui/icons-material/KeyboardArrowDown'
import EraserIcon from '@mui/icons-material/AutoFixNormal'
import FitIcon from '@mui/icons-material/FitScreenOutlined'
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined'
import MeetingIcon from '@mui/icons-material/GroupsOutlined'
import MinusIcon from '@mui/icons-material/Remove'
import PublishIcon from '@mui/icons-material/NearMe'
import RedoIcon from '@mui/icons-material/Redo'
import RotateIcon from '@mui/icons-material/RotateRight'
import UndoIcon from '@mui/icons-material/Undo'

import phaserGame from '../../PhaserGame'
import Bootstrap from '../../scenes/Bootstrap'
import { FRAMES, STUDIO_ATLAS, dirOf, kindById, partsOf } from '../../studio/catalog'
import {
  MAX_COMPUTERS, MAX_DOORS, MAX_NAME, MAX_OBJECTS, MAX_ROOMS, MAX_WHITEBOARDS, OFFICE_H, OFFICE_W, STEP, StudioLayout, StudioObject, StudioRoom, TILE,
  boxOf, buildOffice, closedRooms, countAs, isStudioLayout, nextId, spawnIsFree,
} from '../../studio/layout'
import {
  addObject, change, contentsOf, doorAt, doorRect, inside, moveRoom, nextDir, openDoor, remove, removeRoom, resizeRoom, roomAt, roomRect, spotFor,
} from '../../studio/edit'
import { addPreset, emptyLayout, starterLayout } from '../../studio/presets'
import { FLOORS, Finish, WALLS, drawSprite, groundCanvas } from '../../studio/render'
import type { Rect } from '../../utils/pathfinding'
import { quiver } from '../../theme/quiver'
import StudioPanel, { IconButton, Picked, presetCanvas } from './StudioPanel'

interface Props {
  teamId: string
  teamName: string
  onClose: () => void
}

type Tool = 'build' | 'doors' | 'erase'
type Selection = { type: 'room' | 'object'; id: number } | { type: 'spawn' } | null
interface View {
  x: number
  y: number
  zoom: number
}

const BLUE = '#4f7cff'
const RED = '#e5484d'
const MIN_ZOOM = 0.25
const MAX_ZOOM = 3
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const SPAWN_SIZE = 32

// ─── Undo ────────────────────────────────────────────────────────────────────

interface History {
  past: StudioLayout[]
  now: StudioLayout | null
  future: StudioLayout[]
}
type HistoryAction = { type: 'load' | 'set'; layout: StudioLayout } | { type: 'undo' | 'redo' }

function historyReducer(h: History, a: HistoryAction): History {
  switch (a.type) {
    case 'load':
      return { past: [], now: a.layout, future: [] }
    case 'set':
      return !h.now || a.layout === h.now ? h : { past: [...h.past.slice(-99), h.now], now: a.layout, future: [] }
    case 'undo':
      return h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now!, ...h.future] } : h
    case 'redo':
      return h.future.length ? { past: [...h.past, h.now!], now: h.future[0], future: h.future.slice(1) } : h
  }
}

const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network
const spawnBox = (l: StudioLayout): Rect => ({ x: l.spawn.c * TILE, y: l.spawn.r * TILE, w: SPAWN_SIZE, h: SPAWN_SIZE })

function handlePoint(r: Rect, handle: string) {
  return {
    x: handle.includes('w') ? r.x : handle.includes('e') ? r.x + r.w : r.x + r.w / 2,
    y: handle.includes('n') ? r.y : handle.includes('s') ? r.y + r.h : r.y + r.h / 2,
  }
}

export default function OfficeStudio({ teamId, teamName, onClose }: Props) {
  const [history, dispatch] = useReducer(historyReducer, { past: [], now: null, future: [] })
  // A layout that is being dragged. It becomes one step to undo when the pointer is let go.
  const [draft, setDraft] = useState<StudioLayout | null>(null)
  // The office as it was loaded or last saved, and whether the team has it at all.
  const [baseline, setBaseline] = useState<StudioLayout | null>(null)
  const [stored, setStored] = useState(false)
  const [atlas, setAtlas] = useState<HTMLImageElement | null>(null)
  const [tool, setTool] = useState<Tool>('build')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [selection, setSelection] = useState<Selection>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 })
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth > 700)
  const [space, setSpace] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'leave' | 'help' | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Kept as state, because the dialog puts it on the page after the first effects have run.
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const layout = draft ?? history.now
  const office = useMemo(() => layout && buildOffice(layout), [layout])
  const dirty = !!history.now && history.now !== baseline

  // ─── Loading ───────────────────────────────────────────────────────────────

  useEffect(() => {
    const image = new Image()
    image.onload = () => setAtlas(image)
    image.onerror = () => setLoadError('The furniture pictures could not be loaded. Close the Studio and open it again.')
    image.src = STUDIO_ATLAS
    network()
      .getTeamLayout(teamId)
      .then((found) => {
        const mine = isStudioLayout(found)
        const start = mine ? found : starterLayout()
        dispatch({ type: 'load', layout: start })
        setBaseline(start)
        setStored(mine)
        if (found && !mine) setNote({ text: 'This is a new starting office. Your team keeps its old one until you save.' })
      })
      // Saving over an office that could not be read would lose it, so there is nothing to edit here.
      .catch(() => setLoadError('The saved office could not be loaded. Check your connection, then open the Studio again.'))
  }, [teamId])

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), note.bad ? 7000 : 4500)
    return () => clearTimeout(timer)
  }, [note])

  // A closed tab would lose unsaved work without a word.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Until someone works in the office, all of it stays in sight as the window or the panel changes.
  const viewIsMine = useRef(false)

  // ─── View ──────────────────────────────────────────────────────────────────

  useLayoutEffect(() => {
    if (!stage) return
    let left = stage.getBoundingClientRect().left
    const watch = new ResizeObserver(() => {
      setSize({ w: stage.clientWidth, h: stage.clientHeight })
      // The office stays where it is on the screen when the panel beside it opens or closes.
      const now = stage.getBoundingClientRect().left
      const shift = left - now
      left = now
      if (shift && viewIsMine.current) setView((v) => ({ ...v, x: v.x + shift }))
    })
    watch.observe(stage)
    return () => watch.disconnect()
  }, [stage])

  const fit = useCallback(() => {
    const l = history.now
    if (!l || !size.w) return
    const rects = l.rooms.length ? l.rooms.map(roomRect) : [{ x: 0, y: 0, w: OFFICE_W * TILE, h: OFFICE_H * TILE }]
    const x0 = Math.min(...rects.map((r) => r.x)) - 64
    const y0 = Math.min(...rects.map((r) => r.y)) - 96
    const x1 = Math.max(...rects.map((r) => r.x + r.w)) + 64
    const y1 = Math.max(...rects.map((r) => r.y + r.h)) + 64
    const zoom = Math.max(MIN_ZOOM, Math.min(1.5, size.w / (x1 - x0), size.h / (y1 - y0)))
    setView({ zoom, x: size.w / 2 - ((x0 + x1) / 2) * zoom, y: size.h / 2 - ((y0 + y1) / 2) * zoom })
  }, [history.now, size])

  useEffect(() => {
    if (!viewIsMine.current) fit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!history.now, size])

  const zoomBy = useCallback((factor: number, at?: { x: number; y: number }) => {
    viewIsMine.current = true
    setView((v) => {
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * factor))
      const p = at ?? { x: size.w / 2, y: size.h / 2 }
      return { zoom, x: p.x - ((p.x - v.x) * zoom) / v.zoom, y: p.y - ((p.y - v.y) * zoom) / v.zoom }
    })
  }, [size])

  // React listens to the wheel passively, which would let the page zoom as well.
  useEffect(() => {
    if (!stage) return
    const onWheel = (e: WheelEvent) => {
      if (e.target !== canvasRef.current) return
      e.preventDefault()
      const box = stage.getBoundingClientRect()
      zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0035)), { x: e.clientX - box.left, y: e.clientY - box.top })
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [stage, zoomBy])

  const toWorld = (e: { clientX: number; clientY: number }) => {
    const box = stage!.getBoundingClientRect()
    return { x: (e.clientX - box.left - view.x) / view.zoom, y: (e.clientY - box.top - view.y) / view.zoom }
  }

  // ─── Changing the office ───────────────────────────────────────────────────

  const commit = useCallback((next: StudioLayout) => dispatch({ type: 'set', layout: next }), [])

  const roomFor = (extra: { rooms?: number; objects?: number }): string | null => {
    const l = history.now!
    if (l.objects.length + (extra.objects ?? 0) > MAX_OBJECTS) return `An office holds up to ${MAX_OBJECTS} objects. Erase some first.`
    if (l.rooms.length + (extra.rooms ?? 0) > MAX_ROOMS) return `An office holds up to ${MAX_ROOMS} rooms and areas. Erase some first.`
    return null
  }

  const place = (item: Picked, at: { x: number; y: number }) => {
    const l = history.now
    if (!l || !office) return
    let result: { layout: StudioLayout; id: number }
    let next: Selection
    if ('preset' in item) {
      const full = roomFor({ rooms: item.preset.rooms.length, objects: item.preset.objects.length })
      if (full) return setNote({ text: full, bad: true })
      const spot = presetSpot(item, at)
      result = addPreset(l, item.preset, spot.c, spot.r)
      next = item.preset.rooms.length ? { type: 'room', id: result.id } : null
      setPicked(null)
    } else {
      const full = roomFor({ objects: 1 })
      if (full) return setNote({ text: full, bad: true })
      const spot = spotFor(office.grid, item.looks, at.x, at.y)
      if (!spot.ok) return setNote({ text: `Put the ${kindById(item.looks.k)!.name.toLowerCase()} on a wall.`, bad: true })
      result = addObject(l, item.looks, spot)
      // It stays in hand, so a row of chairs takes one pick and several clicks.
      next = null
    }
    const computers = countAs(result.layout, 'computer')
    const boards = countAs(result.layout, 'whiteboard')
    if (computers > MAX_COMPUTERS && computers > countAs(l, 'computer')) return setNote({ text: `An office connects up to ${MAX_COMPUTERS} computers.`, bad: true })
    if (boards > MAX_WHITEBOARDS && boards > countAs(l, 'whiteboard')) return setNote({ text: `An office connects up to ${MAX_WHITEBOARDS} whiteboards.`, bad: true })
    commit(result.layout)
    setSelection(next)
    setNote(null)
  }

  const presetSpot = (item: Extract<Picked, { preset: unknown }>, at: { x: number; y: number }) => ({
    c: Math.max(0, Math.min(OFFICE_W - item.preset.w, Math.round(at.x / TILE - item.preset.w / 2))),
    r: Math.max(0, Math.min(OFFICE_H - item.preset.h, Math.round(at.y / TILE - item.preset.h / 2))),
  })

  const pick = (item: Picked, now: boolean) => {
    setTool('build')
    setSelection(null)
    if (now) {
      place(item, { x: (size.w / 2 - view.x) / view.zoom, y: (size.h / 2 - view.y) / view.zoom })
      return
    }
    // Choosing the same card again puts it back.
    const same = picked && ('preset' in picked ? 'preset' in item && picked.preset === item.preset : 'looks' in item && picked.looks.k === item.looks.k)
    setPicked(same ? null : item)
    fromPanel.current = !same
  }

  const selectedRoom = selection?.type === 'room' ? layout?.rooms.find((r) => r.id === selection.id) : undefined
  const selectedObject = selection?.type === 'object' ? layout?.objects.find((o) => o.id === selection.id) : undefined

  const duplicate = () => {
    const l = history.now
    if (!l) return
    if (selectedObject) {
      const full = roomFor({ objects: 1 })
      if (full) return setNote({ text: full, bad: true })
      const as = partsOf(selectedObject)[0]?.as
      if (as === 'computer' && countAs(l, 'computer') >= MAX_COMPUTERS) return setNote({ text: `An office connects up to ${MAX_COMPUTERS} computers.`, bad: true })
      if (as === 'whiteboard' && countAs(l, 'whiteboard') >= MAX_WHITEBOARDS) return setNote({ text: `An office connects up to ${MAX_WHITEBOARDS} whiteboards.`, bad: true })
      const id = nextId(l)
      const right = Math.ceil(boxOf(selectedObject).w / STEP)
      const fits = selectedObject.x + 2 * right <= (OFFICE_W * TILE) / STEP
      commit({ ...l, objects: [...l.objects, { ...selectedObject, id, x: selectedObject.x + (fits ? right : -right) }] })
      setSelection({ type: 'object', id })
    }
  }

  const rotate = () => {
    if (picked && 'looks' in picked) {
      const d = nextDir(kindById(picked.looks.k)!, picked.looks.d)
      if (d) setPicked({ looks: { ...picked.looks, d } })
    } else if (selectedObject && history.now) {
      const d = nextDir(kindById(selectedObject.k)!, dirOf(selectedObject))
      if (d) commit(change(history.now, 'objects', selectedObject.id, { d }))
    }
  }

  const deleteSelection = (withContents = false) => {
    if (!history.now) return
    if (selectedObject) commit(remove(history.now, new Set([selectedObject.id])))
    else if (selectedRoom) commit(removeRoom(history.now, selectedRoom, withContents))
    else return
    setSelection(null)
  }

  const nudge = (dx: number, dy: number) => {
    const l = history.now
    if (!l) return
    if (selectedObject) {
      const box = boxOf(selectedObject)
      const wall = kindById(selectedObject.k)?.layer === 'wall'
      const x = Math.max(0, Math.min((OFFICE_W * TILE - box.w) / STEP, selectedObject.x + dx))
      const y = wall ? selectedObject.y : Math.max(0, Math.min((OFFICE_H * TILE - box.h) / STEP, selectedObject.y + dy))
      if (wall && !spotFor(office!.grid, selectedObject, x * STEP + box.w / 2, y * STEP + box.h / 2).ok) return
      commit(change(l, 'objects', selectedObject.id, { x: Math.floor(x), y: Math.floor(y) }))
    } else if (selectedRoom) commit(moveRoom(l, selectedRoom, dx, dy))
    else if (selection?.type === 'spawn') {
      commit({ ...l, spawn: { c: Math.max(0, Math.min(OFFICE_W - 1, l.spawn.c + dx)), r: Math.max(0, Math.min(OFFICE_H - 1, l.spawn.r + dy)) } })
    }
  }

  // ─── What is under the pointer ─────────────────────────────────────────────

  const pixels = useMemo(() => {
    if (!atlas) return null
    const c = document.createElement('canvas')
    c.width = atlas.width
    c.height = atlas.height
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(atlas, 0, 0)
    return ctx.getImageData(0, 0, c.width, c.height)
  }, [atlas])

  // The top object whose picture, not just its box, is here.
  const objectAt = (x: number, y: number): StudioObject | undefined => {
    if (!office || !pixels || !layout) return
    for (let i = office.sprites.length - 1; i >= 0; i--) {
      const s = office.sprites[i]
      const [fx, fy, w, h] = FRAMES[s.frame]
      const dx = Math.floor(x - s.x)
      const dy = Math.floor(y - s.y)
      if (dx < 0 || dy < 0 || dx >= w || dy >= h) continue
      if (pixels.data[((fy + dy) * pixels.width + fx + dx) * 4 + 3] > 60) return layout.objects.find((o) => o.id === s.objectId)
    }
  }

  const handleAt = (x: number, y: number): string | null => {
    if (!selectedRoom) return null
    const r = roomRect(selectedRoom)
    const reach = 9 / view.zoom
    return HANDLES.find((h) => {
      const p = handlePoint(r, h)
      return Math.abs(p.x - x) <= reach && Math.abs(p.y - y) <= reach
    }) ?? null
  }

  // ─── Pointer ───────────────────────────────────────────────────────────────

  type Drag =
    | { kind: 'pan'; sx: number; sy: number; from: View; moved: boolean; click?: Selection }
    | { kind: 'object'; object: StudioObject; dx: number; dy: number; ok: boolean; moved: boolean }
    | { kind: 'room'; room: StudioRoom; x: number; y: number; moved: boolean }
    | { kind: 'resize'; room: StudioRoom; handle: string }
    | { kind: 'spawn' }
    | { kind: 'erase' }
    | { kind: 'place' }
  const drag = useRef<Drag | null>(null)
  const fromPanel = useRef(false)
  const lastErased = useRef<StudioLayout | null>(null)

  const eraseObject = (x: number, y: number) => {
    const base = lastErased.current ?? history.now!
    const o = objectAt(x, y)
    if (!o || !base.objects.some((i) => i.id === o.id)) return false
    lastErased.current = remove(base, new Set([o.id]))
    setDraft(lastErased.current)
    return true
  }

  const onPointerDown = (e: React.PointerEvent) => {
    const l = history.now
    if (!l || !office || drag.current) return
    viewIsMine.current = true
    canvasRef.current?.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toWorld(e)
    const pan = (click?: Selection) => {
      drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, from: view, moved: false, click }
    }
    setDragging(true)
    if (e.button !== 0 || space) return pan()
    if (picked) {
      drag.current = { kind: 'place' }
      return
    }
    if (tool === 'doors') {
      const hit = doorAt(l, office.grid, p.x, p.y)
      if (!hit) return pan()
      if (!hit.open && l.doors.length >= MAX_DOORS) return setNote({ text: `An office has up to ${MAX_DOORS} doorways.`, bad: true })
      commit(hit.open ? { ...l, doors: l.doors.filter((d) => d.id !== hit.door.id) } : openDoor(l, hit.door))
      return
    }
    if (tool === 'erase') {
      lastErased.current = null
      if (eraseObject(p.x, p.y)) {
        drag.current = { kind: 'erase' }
        return
      }
      const door = l.doors.find((d) => inside(doorRect(d), p.x, p.y))
      const room = roomAt(l, p.x, p.y)
      if (door) commit({ ...l, doors: l.doors.filter((d) => d !== door) })
      else if (room) commit(removeRoom(l, room, false))
      else pan()
      return
    }
    const handle = handleAt(p.x, p.y)
    if (handle && selectedRoom) {
      drag.current = { kind: 'resize', room: selectedRoom, handle }
      return
    }
    if (inside(spawnBox(l), p.x, p.y)) {
      setSelection({ type: 'spawn' })
      drag.current = { kind: 'spawn' }
      return
    }
    const object = objectAt(p.x, p.y)
    if (object) {
      const box = boxOf(object)
      setSelection({ type: 'object', id: object.id })
      drag.current = { kind: 'object', object, dx: box.x + box.w / 2 - p.x, dy: box.y + box.h / 2 - p.y, ok: true, moved: false }
      return
    }
    // A chosen room moves when dragged. Anywhere else, dragging moves the view and a click chooses.
    if (selectedRoom && inside(roomRect(selectedRoom), p.x, p.y)) {
      drag.current = { kind: 'room', room: selectedRoom, x: p.x, y: p.y, moved: false }
      return
    }
    const room = roomAt(l, p.x, p.y)
    pan(room ? { type: 'room', id: room.id } : null)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const p = toWorld(e)
    setPointer(p)
    const d = drag.current
    const l = history.now
    if (!d || !l || !office) return
    if (d.kind === 'pan') {
      const dx = e.clientX - d.sx
      const dy = e.clientY - d.sy
      if (Math.hypot(dx, dy) > 4) d.moved = true
      if (d.moved) setView({ ...d.from, x: d.from.x + dx, y: d.from.y + dy })
    } else if (d.kind === 'object') {
      const spot = spotFor(office.grid, d.object, p.x + d.dx, p.y + d.dy)
      d.ok = spot.ok
      if (spot.x !== d.object.x || spot.y !== d.object.y) d.moved = true
      if (d.moved) setDraft(change(l, 'objects', d.object.id, { x: spot.x, y: spot.y }))
    } else if (d.kind === 'room') {
      const next = moveRoom(l, d.room, Math.round((p.x - d.x) / TILE), Math.round((p.y - d.y) / TILE))
      if (next !== l) d.moved = true
      if (d.moved) setDraft(next)
    } else if (d.kind === 'resize') {
      setDraft(resizeRoom(l, d.room, d.handle, Math.round(p.x / TILE), Math.round(p.y / TILE)))
    } else if (d.kind === 'spawn') {
      const c = Math.max(0, Math.min(OFFICE_W - 1, Math.floor(p.x / TILE)))
      const r = Math.max(0, Math.min(OFFICE_H - 1, Math.floor(p.y / TILE)))
      if (c !== layout!.spawn.c || r !== layout!.spawn.r) setDraft({ ...l, spawn: { c, r } })
    } else if (d.kind === 'erase') eraseObject(p.x, p.y)
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    setDragging(false)
    // A card dragged from the panel is let go over the office.
    if (!d && fromPanel.current && picked) {
      fromPanel.current = false
      place(picked, toWorld(e))
      return
    }
    fromPanel.current = false
    if (!d) return
    if (d.kind === 'pan') {
      if (!d.moved && d.click !== undefined) setSelection(d.click)
    } else if (d.kind === 'place' && picked) place(picked, toWorld(e))
    else if (d.kind === 'object' && !d.ok) setNote({ text: `Put the ${kindById(d.object.k)!.name.toLowerCase()} on a wall.`, bad: true })
    else if (draft) commit(draft)
    setDraft(null)
    lastErased.current = null
  }

  const cancelDrag = () => {
    drag.current = null
    lastErased.current = null
    setDragging(false)
    setDraft(null)
  }

  // Letting go over the panel means the card was clicked, not dragged.
  useEffect(() => {
    const up = (e: PointerEvent) => {
      if (e.target !== canvasRef.current) fromPanel.current = false
    }
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [])

  // ─── Saving ────────────────────────────────────────────────────────────────

  const save = async (use: boolean): Promise<boolean> => {
    const l = history.now
    if (!l || busy) return false
    const now = buildOffice(l)
    if (!spawnIsFree(now)) {
      setSelection({ type: 'spawn' })
      setNote({ text: 'People cannot start inside a wall or furniture. Move the start point to a free spot, then save.', bad: true })
      return false
    }
    setBusy(true)
    try {
      await network().setTeamLayout(teamId, l)
      setBaseline(l)
      setStored(true)
      if (use) await network().setTeamMap(teamId, 'team')
      const shut = closedRooms(l, now)
      const done = use ? 'Saved. Your team gets this office when everyone has left the current one.' : 'Saved.'
      setNote({ text: shut.length ? `${done} ${shut.join(', ')}: nobody can walk in. Add a doorway.` : done, bad: shut.length > 0 })
      return true
    } catch (e) {
      setNote({ text: `The office was not saved. ${e instanceof Error && e.message ? e.message : 'Check your connection and try again.'}`, bad: true })
      return false
    } finally {
      setBusy(false)
    }
  }

  const leave = () => (dirty ? setDialog('leave') : onClose())

  // ─── Keyboard ──────────────────────────────────────────────────────────────

  const chooseTool = (t: Tool) => {
    setTool(t)
    setPicked(null)
    setSelection(null)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    // The office behind this window must not hear the keys.
    e.stopPropagation()
    if (dialog) return
    const typing = (e.target as HTMLElement).tagName === 'INPUT'
    const ctrl = e.ctrlKey || e.metaKey
    const key = e.key.toLowerCase()
    if (ctrl && key === 's') {
      e.preventDefault()
      save(false)
      return
    }
    if (typing) return
    const step: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }
    if (ctrl && key === 'z') e.shiftKey ? dispatch({ type: 'redo' }) : dispatch({ type: 'undo' })
    else if (ctrl && key === 'y') dispatch({ type: 'redo' })
    else if (ctrl && key === 'd') duplicate()
    else if (ctrl) return
    else if (key === 'escape') {
      if (drag.current) cancelDrag()
      else if (picked) setPicked(null)
      else if (selection) setSelection(null)
      else if (tool !== 'build') setTool('build')
      else leave()
    } else if (key === 'delete' || key === 'backspace') deleteSelection()
    else if (key === 'r') rotate()
    else if (key === 'b') chooseTool('build')
    else if (key === 'd') chooseTool('doors')
    else if (key === 'e') chooseTool('erase')
    else if (key === '+' || key === '=') zoomBy(1.2)
    else if (key === '-') zoomBy(1 / 1.2)
    else if (key === '0') fit()
    else if (key === ' ' && e.target === canvasRef.current) setSpace(true)
    else if (step[key] && e.target === canvasRef.current) {
      const [dx, dy] = step[key]
      if (selection) nudge(dx, dy)
      else setView((v) => ({ ...v, x: v.x - dx * 60, y: v.y - dy * 60 }))
    } else return
    e.preventDefault()
  }

  // ─── Drawing ───────────────────────────────────────────────────────────────

  // Floors and walls only change when rooms or doors do, so moving a chair does not redraw them.
  const ground = useMemo(
    () => (office ? groundCanvas(office.grid) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout?.rooms, layout?.doors]
  )
  const presetPicture = useMemo(() => (picked && 'preset' in picked && atlas ? presetCanvas(picked.preset, atlas) : null), [picked, atlas])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !size.w || !office || !layout || !atlas || !ground) return
    const frame = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1
      const w = Math.round(size.w * dpr)
      const h = Math.round(size.h * dpr)
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#c3dcc3'
      ctx.fillRect(0, 0, w, h)
      const k = view.zoom * dpr
      ctx.setTransform(k, 0, 0, k, Math.round(view.x * dpr), Math.round(view.y * dpr))
      ctx.imageSmoothingEnabled = k < 1
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(ground, 0, 0)
      for (const s of office.sprites) drawSprite(ctx, atlas, s)

      const line = 1.5 / view.zoom
      const outline = (r: Rect, color: string, width = line, grow = 0) => {
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.strokeRect(r.x - grow, r.y - grow, r.w + 2 * grow, r.h + 2 * grow)
      }
      const tint = (r: Rect, color: string) => {
        ctx.globalAlpha = 0.25
        ctx.fillStyle = color
        ctx.fillRect(r.x, r.y, r.w, r.h)
        ctx.globalAlpha = 1
      }

      // Where people appear.
      const spawn = spawnBox(layout)
      const cx = spawn.x + spawn.w / 2
      const cy = spawn.y + spawn.h / 2
      ctx.beginPath()
      ctx.arc(cx, cy, 13, 0, Math.PI * 2)
      ctx.fillStyle = selection?.type === 'spawn' ? BLUE : '#1f2430'
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx - 4, cy - 6)
      ctx.lineTo(cx + 7, cy)
      ctx.lineTo(cx - 4, cy + 6)
      ctx.closePath()
      ctx.fillStyle = '#ffffff'
      ctx.fill()

      if (selectedRoom) {
        const r = roomRect(selectedRoom)
        outline(r, BLUE, 2 / view.zoom)
        const s = 8 / view.zoom
        for (const name of HANDLES) {
          const p = handlePoint(r, name)
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s)
          outline({ x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }, BLUE)
        }
      }
      if (selectedObject) {
        const d = drag.current
        const bad = d?.kind === 'object' && !d.ok
        if (bad) tint(boxOf(selectedObject), RED)
        outline(boxOf(selectedObject), bad ? RED : BLUE, 2 / view.zoom, 3)
      }

      if (!pointer || dragging && drag.current?.kind !== 'place') return
      if (picked && 'preset' in picked && presetPicture) {
        const { c, r } = presetSpot(picked, pointer)
        ctx.globalAlpha = 0.8
        ctx.drawImage(presetPicture, c * TILE, r * TILE)
        ctx.globalAlpha = 1
        outline({ x: c * TILE, y: r * TILE, w: picked.preset.w * TILE, h: picked.preset.h * TILE }, BLUE, 2 / view.zoom)
      } else if (picked && 'looks' in picked) {
        const spot = spotFor(office.grid, picked.looks, pointer.x, pointer.y)
        const box = boxOf({ ...picked.looks, id: 0, x: spot.x, y: spot.y })
        ctx.globalAlpha = 0.75
        for (const part of partsOf(picked.looks)) drawSprite(ctx, atlas, { frame: part.frame, x: box.x + part.dx, y: box.y + part.dy })
        ctx.globalAlpha = 1
        if (!spot.ok) tint(box, RED)
        outline(box, spot.ok ? BLUE : RED, line, 3)
      } else if (tool === 'doors') {
        const hit = doorAt(layout, office.grid, pointer.x, pointer.y)
        if (hit) {
          const r = doorRect(hit.door)
          tint(r, hit.open ? RED : BLUE)
          outline(r, hit.open ? RED : BLUE, 2 / view.zoom)
        }
      } else if (tool === 'erase') {
        const o = objectAt(pointer.x, pointer.y)
        const door = o ? undefined : layout.doors.find((d) => inside(doorRect(d), pointer.x, pointer.y))
        const room = o || door ? undefined : roomAt(layout, pointer.x, pointer.y)
        const r = o ? boxOf(o) : door ? doorRect(door) : room ? roomRect(room) : null
        if (r) {
          if (!room) tint(r, RED)
          outline(r, RED, 2 / view.zoom)
        }
      } else {
        const o = objectAt(pointer.x, pointer.y)
        const room = o ? undefined : roomAt(layout, pointer.x, pointer.y)
        if (o && o.id !== selectedObject?.id) outline(boxOf(o), 'rgba(79, 124, 255, 0.7)', line, 2)
        else if (room && room.id !== selectedRoom?.id) outline(roomRect(room), 'rgba(79, 124, 255, 0.5)', line)
      }
    })
    return () => cancelAnimationFrame(frame)
  })

  const cursor = (() => {
    if (space || drag.current?.kind === 'pan') return dragging ? 'grabbing' : 'grab'
    if (picked) return 'copy'
    if (tool === 'doors') return 'pointer'
    if (tool === 'erase') return 'crosshair'
    if (!pointer || !layout) return 'default'
    const handle = drag.current?.kind === 'resize' ? drag.current.handle : handleAt(pointer.x, pointer.y)
    if (handle) return `${handle}-resize`
    if (inside(spawnBox(layout), pointer.x, pointer.y) || objectAt(pointer.x, pointer.y)) return 'move'
    if (selectedRoom && inside(roomRect(selectedRoom), pointer.x, pointer.y)) return 'move'
    return 'default'
  })()

  // ─── Page ──────────────────────────────────────────────────────────────────

  const anchor = selectedRoom ? roomRect(selectedRoom) : selectedObject ? boxOf(selectedObject) : selection?.type === 'spawn' && layout ? spawnBox(layout) : null
  const hint = picked
    ? 'looks' in picked
      ? `Click to place.${(kindById(picked.looks.k)!.dirs?.length ?? 0) > 1 ? ' R turns it.' : ''} Esc when you are done.`
      : 'Click to place it. Esc to cancel.'
    : tool === 'doors'
      ? 'Click a wall to open a doorway. Click a doorway to close it.'
      : tool === 'erase'
        ? 'Click or drag over things to erase them.'
        : null

  const railButton = (label: string, keys: string, icon: React.ReactNode, onClick: () => void, extra: { on?: boolean; off?: boolean } = {}) => (
    <RailButton type="button" aria-label={label} title={keys ? `${label} (${keys})` : label} aria-pressed={extra.on} $on={!!extra.on} disabled={extra.off} onClick={onClick}>
      {icon}
    </RailButton>
  )

  return (
    <Dialog open fullScreen onClose={(_, reason) => reason !== 'escapeKeyDown' && leave()} onKeyDown={onKeyDown} onKeyUp={(e) => e.key === ' ' && setSpace(false)} aria-label={`Studio: ${teamName}`} slotProps={{ paper: { sx: { background: quiver.background, overflow: 'hidden' } } }}>
      <Shell>
        <Rail aria-label="Tools">
          {railButton('Build', 'B', <BuildIcon />, () => { chooseTool('build'); setPanelOpen(true) }, { on: tool === 'build' })}
          {railButton('Doorways', 'D', <DoorIcon />, () => chooseTool('doors'), { on: tool === 'doors' })}
          {railButton('Undo', 'Ctrl+Z', <UndoIcon />, () => dispatch({ type: 'undo' }), { off: !history.past.length })}
          {railButton('Redo', 'Ctrl+Y', <RedoIcon />, () => dispatch({ type: 'redo' }), { off: !history.future.length })}
          <span />
          {railButton('Erase', 'E', <EraserIcon />, () => chooseTool('erase'), { on: tool === 'erase' })}
          <PublishButton type="button" aria-label="Save and use in the office" title="Save and use in the office" disabled={!history.now || busy} onClick={() => save(true)}>
            <PublishIcon />
          </PublishButton>
          {railButton('Help', '', <HelpIcon />, () => setDialog('help'))}
        </Rail>
        {panelOpen && atlas && history.now && (
          <PanelHolder>
            <StudioPanel atlas={atlas} picked={picked} used={history.now.objects.length / MAX_OBJECTS} onPick={pick} onCollapse={() => setPanelOpen(false)} />
          </PanelHolder>
        )}
        <Stage ref={setStage}>
          <canvas
            ref={canvasRef}
            tabIndex={0}
            role="application"
            aria-label="Office plan. Arrow keys move what is selected, or the view."
            style={{ width: size.w, height: size.h, cursor }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={cancelDrag}
            onPointerLeave={() => setPointer(null)}
            onContextMenu={(e) => e.preventDefault()}
          />
          <TopBar>
            <strong>{teamName}</strong>
            <span>{!history.now ? 'Loading…' : dirty ? 'Not saved' : stored ? 'Saved' : 'New office'}</span>
            <Button size="small" variant="outlined" color="secondary" disabled={!history.now || busy || (!dirty && stored)} onClick={() => save(false)}>Save</Button>
            <Button size="small" variant="contained" disabled={!history.now || busy} onClick={() => save(true)}>Use in office</Button>
            <IconButton type="button" onClick={leave} aria-label="Close the Studio" title="Close"><CloseIcon /></IconButton>
          </TopBar>
          <ZoomBar>
            <IconButton type="button" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out" title="Zoom out (-)"><MinusIcon /></IconButton>
            <span>{Math.round(view.zoom * 100)}%</span>
            <IconButton type="button" onClick={() => zoomBy(1.2)} aria-label="Zoom in" title="Zoom in (+)"><AddIcon /></IconButton>
            <IconButton type="button" onClick={fit} aria-label="Show the whole office" title="Show the whole office (0)"><FitIcon /></IconButton>
          </ZoomBar>
          {anchor && layout && !dragging && (
            <SelectionBar
              key={selection!.type === 'spawn' ? 'spawn' : `${selection!.type}${(selection as { id: number }).id}`}
              anchor={{ x: anchor.x * view.zoom + view.x, y: anchor.y * view.zoom + view.y, w: anchor.w * view.zoom, h: anchor.h * view.zoom }}
              stage={size}
              layout={layout}
              room={selectedRoom}
              object={selectedObject}
              onChange={commit}
              onRotate={rotate}
              onDuplicate={duplicate}
              onDelete={deleteSelection}
            />
          )}
          <Status role="status">
            {note ? <Toast $bad={!!note.bad}>{note.text}</Toast> : hint && <Toast $bad={false}>{hint}</Toast>}
          </Status>
          {(loadError || !history.now || !atlas) && (
            <Cover>
              {loadError ? (
                <>
                  <p>{loadError}</p>
                  <Button variant="outlined" color="secondary" onClick={onClose}>Close the Studio</Button>
                </>
              ) : (
                <p>Loading your office…</p>
              )}
            </Cover>
          )}
        </Stage>
      </Shell>

      <Dialog open={dialog === 'leave'} onClose={() => setDialog(null)} aria-labelledby="studio-leave">
        <DialogTitle id="studio-leave">Save this office first?</DialogTitle>
        <DialogContent>Your last changes are not saved yet.</DialogContent>
        <DialogActions>
          <Button color="secondary" onClick={() => setDialog(null)}>Keep editing</Button>
          <Button color="error" onClick={onClose}>Discard changes</Button>
          <Button variant="contained" disabled={busy} onClick={async () => { const ok = await save(false); ok ? onClose() : setDialog(null) }}>Save and close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog === 'help'} onClose={() => setDialog(null)} aria-labelledby="studio-help">
        <DialogTitle id="studio-help">How the Studio works</DialogTitle>
        <DialogContent>
          <Help>
            <dt>Add</dt><dd>Pick a card, then click in the office, or drag the card there.</dd>
            <dt>Move</dt><dd>Drag an object. Click a room first, then drag it: everything inside comes along.</dd>
            <dt>Resize</dt><dd>Click a room and pull one of its white squares.</dd>
            <dt>Doorways</dt><dd>Choose the door tool and click a wall.</dd>
            <dt>Start point</dt><dd>Drag the round arrow to where people should appear.</dd>
            <dt>Look around</dt><dd>Drag empty floor or grass, or hold Space. The mouse wheel zooms.</dd>
            <dt>Keys</dt><dd>R turns, Ctrl+D copies, Delete removes, arrow keys nudge, Ctrl+Z undoes, Ctrl+S saves.</dd>
          </Help>
          <StartOver>
            <Button size="small" variant="outlined" color="secondary" onClick={() => { commit(starterLayout()); setSelection(null); setDialog(null) }}>Load the example office</Button>
            <Button size="small" variant="outlined" color="secondary" onClick={() => { commit(emptyLayout()); setSelection(null); setDialog(null) }}>Clear everything</Button>
          </StartOver>
          <small>You can undo both.</small>
        </DialogContent>
        <DialogActions><Button onClick={() => setDialog(null)}>Close</Button></DialogActions>
      </Dialog>
    </Dialog>
  )
}

// ─── The toolbar over the chosen room or object ──────────────────────────────

interface BarProps {
  anchor: Rect
  stage: { w: number; h: number }
  layout: StudioLayout
  room?: StudioRoom
  object?: StudioObject
  onChange: (l: StudioLayout) => void
  onRotate: () => void
  onDuplicate: () => void
  onDelete: (withContents?: boolean) => void
}

function SelectionBar({ anchor, stage, layout, room, object, onChange, onRotate, onDuplicate, onDelete }: BarProps) {
  const [open, setOpen] = useState<'floor' | 'wall' | 'style' | 'delete' | null>(null)
  const [name, setName] = useState(room?.name ?? '')
  const [size, setSize] = useState({ w: 0, h: 44 })
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => setSize({ w: ref.current!.offsetWidth, h: ref.current!.offsetHeight }), [room?.kind, object?.k, stage.w])
  useEffect(() => setName(room?.name ?? ''), [room?.name])

  const kind = object && kindById(object.k)
  const above = anchor.y - size.h - 12 >= 8
  const top = above ? anchor.y - size.h - 12 : Math.min(stage.h - size.h - 16, anchor.y + anchor.h + 12)
  const left = Math.max(8, Math.min(stage.w - size.w - 8, anchor.x + anchor.w / 2 - size.w / 2))
  const toggle = (what: typeof open) => setOpen(open === what ? null : what)

  const saveName = () => {
    const text = name.trim().slice(0, MAX_NAME)
    if (room && text !== room.name) onChange(change(layout, 'rooms', room.id, { name: text }))
  }

  const swatches = (label: string, list: Finish[], now: string, choose: (id: string) => void) => (
    <Swatches role="group" aria-label={label}>
      {list.map((f) => (
        <Swatch key={f.id} type="button" title={f.name} aria-label={f.name} aria-pressed={f.id === now} $on={f.id === now} style={{ background: f.color }} onClick={() => choose(f.id)} />
      ))}
    </Swatches>
  )

  return (
    <Bar ref={ref} style={{ top, left }} $up={top > stage.h / 2} role="toolbar" aria-label="Change the selection">
      {room && (
        <>
          <NameInput
            value={name}
            maxLength={MAX_NAME}
            placeholder={room.kind === 'room' ? 'Room name' : 'Area name'}
            aria-label={room.kind === 'room' ? 'Room name' : 'Area name'}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') setName(room.name)
            }}
          />
          <BarButton type="button" aria-expanded={open === 'floor'} onClick={() => toggle('floor')}>
            Floor <Dot style={{ background: FLOORS.find((f) => f.id === room.floor)?.color }} /> <DownIcon />
          </BarButton>
          {room.kind === 'room' && (
            <>
              <BarButton type="button" aria-expanded={open === 'wall'} onClick={() => toggle('wall')}>
                Wall <Dot style={{ background: WALLS.find((f) => f.id === room.wall)?.color }} /> <DownIcon />
              </BarButton>
              <BarButton
                type="button"
                aria-pressed={!!room.meeting}
                $on={!!room.meeting}
                title="People inside show as in a meeting"
                onClick={() => onChange(change(layout, 'rooms', room.id, { meeting: !room.meeting, ...(!room.meeting && !room.name ? { name: 'Meeting room' } : {}) }))}
              >
                <MeetingIcon /> Meetings
              </BarButton>
            </>
          )}
        </>
      )}
      {object && kind && (
        <>
          <BarLabel>{kind.name}</BarLabel>
          {kind.styles && (
            <BarButton type="button" aria-expanded={open === 'style'} onClick={() => toggle('style')}>
              Style <Dot style={{ background: (kind.styles.find((s) => s.id === object.s) ?? kind.styles[0]).color }} /> <DownIcon />
            </BarButton>
          )}
          {(kind.dirs?.length ?? 0) > 1 && <IconButton type="button" onClick={onRotate} aria-label="Turn" title="Turn (R)"><RotateIcon /></IconButton>}
          <IconButton type="button" onClick={onDuplicate} aria-label="Duplicate" title="Duplicate (Ctrl+D)"><CopyIcon /></IconButton>
        </>
      )}
      {!room && !object && <BarLabel>People start here. Drag it to another spot.</BarLabel>}
      {(room || object) && (
        <IconButton
          type="button"
          aria-label="Delete"
          title="Delete"
          onClick={() => (room && contentsOf(layout, room).size ? toggle('delete') : onDelete())}
        >
          <DeleteIcon />
        </IconButton>
      )}
      {open === 'floor' && room && swatches('Floor', FLOORS, room.floor, (floor) => onChange(change(layout, 'rooms', room.id, { floor })))}
      {open === 'wall' && room && swatches('Wall', WALLS, room.wall, (wall) => onChange(change(layout, 'rooms', room.id, { wall })))}
      {open === 'style' && object && kind?.styles && swatches('Style', kind.styles, object.s ?? kind.styles[0].id, (s) => onChange(change(layout, 'objects', object.id, { s })))}
      {open === 'delete' && room && (
        <Choices role="group" aria-label="Delete">
          <button type="button" onClick={() => onDelete(false)}>Delete the {room.kind} only</button>
          <button type="button" onClick={() => onDelete(true)}>Delete it with everything inside</button>
        </Choices>
      )}
    </Bar>
  )
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const Shell = styled.div`
  position: relative;
  display: flex;
  height: 100%;
  font-family: ${quiver.font};
  color: ${quiver.foreground};
`

const Rail = styled.nav`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 48px;
  flex: none;
  padding: 12px 0;
  background: ${quiver.sidebar};
  border-right: 1px solid ${quiver.border};
  > span {
    flex: 1;
  }
`

const RailButton = styled(IconButton)<{ $on: boolean }>`
  width: 36px;
  height: 36px;
  background: ${(p) => (p.$on ? quiver.brandSoft : 'transparent')};
  color: ${(p) => (p.$on ? quiver.foreground : quiver.mutedForeground)};
`

const PublishButton = styled(IconButton)`
  width: 36px;
  height: 36px;
  background: ${quiver.brand};
  color: ${quiver.brandForeground};
  &:hover:not(:disabled) {
    background: ${quiver.brand};
    filter: brightness(1.15);
  }
`

const PanelHolder = styled.div`
  flex: none;
  height: 100%;
  /* On a phone the panel lies over the office instead of squeezing it. */
  @media (max-width: 700px) {
    position: absolute;
    left: 48px;
    z-index: 3;
  }
`

const Stage = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  canvas {
    display: block;
    touch-action: none;
  }
  > canvas:focus-visible {
    outline: 2px solid ${quiver.brand};
    outline-offset: -2px;
  }
`

const floating = `
  position: absolute;
  display: flex;
  align-items: center;
  border-radius: 12px;
  background: #1c1f2a;
  color: #f5f6fa;
  box-shadow: 0 6px 20px rgba(10, 14, 30, 0.28);
`

const TopBar = styled.div`
  ${floating}
  top: 12px;
  right: 12px;
  gap: 8px;
  padding: 6px 6px 6px 14px;
  max-width: calc(100% - 24px);
  font-size: 0.85rem;
  strong {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  span {
    color: ${quiver.mutedForeground};
    white-space: nowrap;
  }
  button {
    white-space: nowrap;
    flex: none;
  }
  @media (max-width: 700px) {
    gap: 4px;
    padding-left: 10px;
    strong {
      display: none;
    }
    span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
`

const ZoomBar = styled.div`
  ${floating}
  right: 12px;
  bottom: 12px;
  padding: 4px;
  font-size: 0.8rem;
  span {
    min-width: 44px;
    text-align: center;
  }
`

const Bar = styled.div<{ $up: boolean }>`
  ${floating}
  flex-wrap: wrap; /* two rows on a phone */
  gap: 4px;
  min-height: 44px;
  width: max-content;
  max-width: calc(100% - 16px);
  padding: 6px;
  z-index: 2;
  font-size: 0.85rem;
  white-space: nowrap;
  > [role='group'] {
    position: absolute;
    left: 0;
    ${(p) => (p.$up ? 'bottom: calc(100% + 6px);' : 'top: calc(100% + 6px);')}
    border-radius: 12px;
    background: #1c1f2a;
    box-shadow: 0 6px 20px rgba(10, 14, 30, 0.28);
  }
`

const BarLabel = styled.span`
  padding: 0 8px;
`

const BarButton = styled.button<{ $on?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: ${(p) => (p.$on ? quiver.brandSoft : 'transparent')};
  color: inherit;
  font: inherit;
  cursor: pointer;
  svg {
    width: 18px;
    height: 18px;
  }
  &:hover {
    background: ${(p) => (p.$on ? quiver.brandSoft : 'rgba(255, 255, 255, 0.1)')};
  }
  &:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: -2px;
  }
`

const NameInput = styled.input`
  width: 128px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
  color: inherit;
  font: inherit;
  &::placeholder {
    color: rgba(255, 255, 255, 0.6);
  }
  &:focus {
    outline: 0;
    border-color: ${BLUE};
  }
`

const Dot = styled.i`
  width: 18px;
  height: 18px;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, 0.5);
`

const Swatches = styled.div`
  display: grid;
  grid-template-columns: repeat(5, 32px);
  gap: 8px;
  padding: 10px;
`

const Swatch = styled.button<{ $on: boolean }>`
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 8px;
  cursor: pointer;
  box-shadow: ${(p) => (p.$on ? `0 0 0 2px #1c1f2a, 0 0 0 4px ${BLUE}` : 'none')};
  &:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 2px;
  }
`

const Choices = styled.div`
  display: grid;
  padding: 6px;
  button {
    padding: 8px 12px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button:hover,
  button:focus-visible {
    background: rgba(255, 255, 255, 0.1);
    outline: 0;
  }
`

const Status = styled.div`
  position: absolute;
  left: 12px;
  right: 200px;
  bottom: 12px;
  display: flex;
  justify-content: center;
  pointer-events: none;
  @media (max-width: 700px) {
    right: 12px;
    bottom: 64px;
  }
`

const Toast = styled.p<{ $bad: boolean }>`
  margin: 0;
  padding: 10px 14px;
  max-width: 560px;
  border-radius: 12px;
  background: #1c1f2a;
  border: 1px solid ${(p) => (p.$bad ? RED : 'transparent')};
  color: #f5f6fa;
  font-size: 0.85rem;
  box-shadow: 0 6px 20px rgba(10, 14, 30, 0.28);
`

const Cover = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  background: ${quiver.background};
  text-align: center;
`

const Help = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 8px 16px;
  margin: 0;
  font-size: 0.9rem;
  dt {
    font-weight: 600;
  }
  dd {
    margin: 0;
    color: ${quiver.mutedForeground};
  }
`

const StartOver = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 20px 0 6px;
`
