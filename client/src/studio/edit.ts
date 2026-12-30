import type { Rect } from '../utils/pathfinding'
import { Kind, kindById, sizeOf, Looks } from './catalog'
import {
  Grid, OFFICE_H, OFFICE_W, STEP, StudioDoor, StudioLayout, StudioObject, StudioRoom, TILE, WALL_H, boxOf, buildGrid, cellAt, nextId,
} from './layout'

// What the Studio can do to an office. Each function returns a new layout and leaves the old one alone,
// so undo only has to keep the old ones.

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

export const roomRect = (r: StudioRoom): Rect => ({ x: r.x * TILE, y: r.y * TILE, w: r.w * TILE, h: r.h * TILE })
export const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
export const smallest = (kind: StudioRoom['kind']) => (kind === 'room' ? { w: 3, h: 5 } : { w: 1, h: 1 })

export const doorRect = (d: StudioDoor): Rect =>
  d.side === 'h'
    ? { x: d.x * TILE, y: d.y * TILE, w: d.len * TILE, h: WALL_H * TILE }
    : { x: d.x * TILE - 8, y: d.y * TILE, w: 16, h: d.len * TILE }

// Where an object stands: the middle of its foot, or the middle of the picture for things on a wall.
function standsAt(o: StudioObject) {
  const box = boxOf(o)
  const wall = kindById(o.k)?.layer === 'wall'
  return { x: box.x + box.w / 2, y: wall ? box.y + box.h / 2 : box.y + box.h - 10 }
}

// Everything that belongs to a room and goes along with it.
export function contentsOf(layout: StudioLayout, room: StudioRoom): Set<number> {
  const rect = roomRect(room)
  const ids = new Set<number>()
  for (const o of layout.objects) {
    const p = standsAt(o)
    if (inside(rect, p.x, p.y)) ids.add(o.id)
  }
  for (const r of layout.rooms) {
    if (r.id === room.id || r.w * r.h >= room.w * room.h) continue
    if (r.x >= room.x && r.y >= room.y && r.x + r.w <= room.x + room.w && r.y + r.h <= room.y + room.h) ids.add(r.id)
  }
  if (room.kind === 'room') {
    for (const d of layout.doors) {
      const end = d.side === 'h' ? { x: d.x + d.len, y: d.y + WALL_H } : { x: d.x, y: d.y + d.len }
      if (d.x >= room.x && d.y >= room.y && end.x <= room.x + room.w && end.y <= room.y + room.h) ids.add(d.id)
    }
  }
  return ids
}

export function moveRoom(layout: StudioLayout, room: StudioRoom, dc: number, dr: number): StudioLayout {
  const c = clamp(dc, -room.x, OFFICE_W - room.x - room.w)
  const r = clamp(dr, -room.y, OFFICE_H - room.y - room.h)
  if (!c && !r) return layout
  const ids = contentsOf(layout, room).add(room.id)
  const tiles = <T extends { id: number; x: number; y: number }>(list: T[]) =>
    list.map((i) => (ids.has(i.id) ? { ...i, x: i.x + c, y: i.y + r } : i))
  const k = TILE / STEP
  return {
    ...layout,
    rooms: tiles(layout.rooms),
    doors: tiles(layout.doors),
    objects: layout.objects.map((o) => (ids.has(o.id) ? { ...o, x: o.x + c * k, y: o.y + r * k } : o)),
  }
}

// `handle` names the sides being pulled, such as 'n', 'e' or 'sw'. Doors and pictures on a pulled
// wall stay on it.
export function resizeRoom(layout: StudioLayout, room: StudioRoom, handle: string, c: number, r: number): StudioLayout {
  const min = smallest(room.kind)
  let { x, y } = room
  let right = x + room.w
  let bottom = y + room.h
  if (handle.includes('w')) x = clamp(c, 0, right - min.w)
  if (handle.includes('e')) right = clamp(c, x + min.w, OFFICE_W)
  if (handle.includes('n')) y = clamp(r, 0, bottom - min.h)
  if (handle.includes('s')) bottom = clamp(r, y + min.h, OFFICE_H)
  const next = { ...room, x, y, w: right - x, h: bottom - y }
  if (next.x === room.x && next.y === room.y && next.w === room.w && next.h === room.h) return layout
  const rooms = layout.rooms.map((i) => (i.id === room.id ? next : i))
  if (room.kind === 'area') return { ...layout, rooms }

  const top = next.y - room.y
  const foot = next.y + next.h - (room.y + room.h)
  const left = next.x - room.x
  const far = next.x + next.w - (room.x + room.w)
  const mine = contentsOf(layout, room)
  const doors = layout.doors.map((d) => {
    if (!mine.has(d.id)) return d
    if (d.side === 'h') return d.y === room.y ? { ...d, y: d.y + top } : d.y === room.y + room.h - WALL_H ? { ...d, y: d.y + foot } : d
    return d.x === room.x ? { ...d, x: d.x + left } : d.x === room.x + room.w ? { ...d, x: d.x + far } : d
  })
  const k = TILE / STEP
  const objects = layout.objects.map((o) => {
    if (!mine.has(o.id) || kindById(o.k)?.layer !== 'wall') return o
    const at = standsAt(o).y / TILE
    const by = at < room.y + WALL_H ? top : at >= room.y + room.h - WALL_H ? foot : 0
    return by ? { ...o, y: o.y + by * k } : o
  })
  return { ...layout, rooms, doors, objects }
}

export function change<T extends 'rooms' | 'objects'>(layout: StudioLayout, list: T, id: number, patch: Partial<StudioLayout[T][number]>): StudioLayout {
  return { ...layout, [list]: (layout[list] as { id: number }[]).map((i) => (i.id === id ? { ...i, ...patch } : i)) }
}

export function remove(layout: StudioLayout, ids: Set<number>): StudioLayout {
  const keep = (i: { id: number }) => !ids.has(i.id)
  return { ...layout, rooms: layout.rooms.filter(keep), doors: layout.doors.filter(keep), objects: layout.objects.filter(keep) }
}

// A room's own doors go with it, or they would open whatever wall is built there next.
export function removeRoom(layout: StudioLayout, room: StudioRoom, withContents: boolean): StudioLayout {
  const contents = contentsOf(layout, room)
  const doors = new Set(layout.doors.map((d) => d.id))
  const ids = new Set([...contents].filter((id) => withContents || doors.has(id)))
  return remove(layout, ids.add(room.id))
}

export interface Spot {
  // In steps of 8 pixels.
  x: number
  y: number
  ok: boolean
}

// Where an object lands when its middle is held at px, py. Things for a wall need one, and settle on it.
export function spotFor(grid: Grid, o: Looks, px: number, py: number): Spot {
  const { w, h } = sizeOf(o)
  const x = clamp(Math.round((px - w / 2) / STEP), 0, Math.floor((OFFICE_W * TILE - w) / STEP))
  const y = clamp(Math.round((py - h / 2) / STEP), 0, Math.floor((OFFICE_H * TILE - h) / STEP))
  if (kindById(o.k)?.layer !== 'wall') return { x, y, ok: true }
  const r = Math.floor(py / TILE)
  const middle = cellAt(grid, Math.floor((x * STEP + w / 2) / TILE), r)
  if (!middle?.wall) return { x, y, ok: false }
  const top = (r - middle.row) * TILE
  // Its middle half must be on the wall, so it does not hang in a doorway.
  const ok = [0.25, 0.75].every((f) => cellAt(grid, Math.floor((x * STEP + w * f) / TILE), r)?.wall)
  return { x, y: (top + Math.floor((WALL_H * TILE - h) / 2 / STEP) * STEP) / STEP, ok }
}

export function addObject(layout: StudioLayout, looks: Looks, spot: Spot) {
  const id = nextId(layout)
  const o: StudioObject = { id, k: looks.k, ...(looks.s ? { s: looks.s } : {}), ...(looks.d ? { d: looks.d } : {}), x: spot.x, y: spot.y }
  return { layout: { ...layout, objects: [...layout.objects, o] }, id }
}

// The doorway under the pointer, or the one a click would open. Doorways are two tiles wide.
export function doorAt(layout: StudioLayout, grid: Grid, px: number, py: number): { door: StudioDoor; open: boolean } | null {
  const open = layout.doors.find((d) => inside(doorRect(d), px, py))
  if (open) return { door: open, open: true }

  const c = Math.floor(px / TILE)
  const r = Math.floor(py / TILE)
  const cell = cellAt(grid, c, r)
  if (cell?.wall) {
    const y = r - cell.row
    const isWall = (at: number) => cellAt(grid, at, y)?.wall && cellAt(grid, at, y + 1)?.wall
    const want = Math.round(px / TILE - 1)
    const x = [want, c, c - 1].find((s) => isWall(s) && isWall(s + 1))
    return x === undefined ? null : { door: { id: 0, side: 'h', x, y, len: 2 }, open: false }
  }
  const edge = Math.round(px / TILE)
  if (Math.abs(px - edge * TILE) > 12) return null
  const isEdge = (at: number) => grid.edges.has(`${edge},${at}`) && !(cellAt(grid, edge, at)?.wall && cellAt(grid, edge - 1, at)?.wall)
  const y = [Math.round(py / TILE - 1), r, r - 1].find((s) => isEdge(s) && isEdge(s + 1))
  return y === undefined ? null : { door: { id: 0, side: 'v', x: edge, y, len: 2 }, open: false }
}

// Opens a doorway. Windows and pictures that hung there come down with the wall.
export function openDoor(layout: StudioLayout, door: StudioDoor): StudioLayout {
  const next = { ...layout, doors: [...layout.doors, { ...door, id: nextId(layout) }] }
  if (door.side === 'v') return next
  const before = buildGrid(layout)
  const after = buildGrid(next)
  const hangs = (grid: Grid, o: StudioObject) => {
    const p = standsAt(o)
    return spotFor(grid, o, p.x, p.y).ok
  }
  return { ...next, objects: next.objects.filter((o) => kindById(o.k)?.layer !== 'wall' || !hangs(before, o) || hangs(after, o)) }
}

// Rooms are found from the inside out: the smallest one under the pointer wins.
export function roomAt(layout: StudioLayout, px: number, py: number): StudioRoom | undefined {
  return layout.rooms.filter((r) => inside(roomRect(r), px, py)).sort((a, b) => a.w * a.h - b.w * b.h)[0]
}

export const nextDir = (kind: Kind, now: StudioObject['d']) =>
  kind.dirs && kind.dirs.length > 1 ? kind.dirs[(kind.dirs.indexOf(now ?? kind.dirs[0]) + 1) % kind.dirs.length] : undefined
