import type { ChairDir } from '../maps/teamLayout'
import type { Rect } from '../utils/pathfinding'
import { FRAMES, Part, dirOf, kindById, partsOf, sizeOf } from './catalog'

// An office made in the Studio: walled rooms, floor areas, doorways and objects on a big lawn.
// The server checks a saved layout (server/nakama/src/studioLayout.ts). Keep the limits in step.

export const OFFICE_W = 64
export const OFFICE_H = 48
export const TILE = 32
// Objects are placed in steps of 8 pixels, a quarter of a tile.
export const STEP = 8
// A wall seen from the front is two tiles high.
export const WALL_H = 2
export const MAX_ROOMS = 80
export const MAX_DOORS = 120
export const MAX_OBJECTS = 800
// What one office can connect (server/nakama/src/match.ts).
export const MAX_COMPUTERS = 32
export const MAX_WHITEBOARDS = 8

export const MAX_NAME = 40

export interface StudioRoom {
  id: number
  // A room has walls. An area is only a floor, such as a carpet under a team's desks.
  kind: 'room' | 'area'
  name: string
  // People in a meeting room show as in a meeting.
  meeting?: boolean
  x: number
  y: number
  w: number
  h: number
  floor: string
  wall: string
}

// An opening in a wall. 'h' cuts a wall seen from the front; 'v' cuts a side wall at column x.
export interface StudioDoor {
  id: number
  side: 'h' | 'v'
  x: number
  y: number
  len: number
}

// x and y are the top left corner, in steps of 8 pixels.
export interface StudioObject {
  id: number
  k: string
  s?: string
  d?: ChairDir
  x: number
  y: number
}

export interface StudioLayout {
  version: 2
  width: number
  height: number
  spawn: { c: number; r: number }
  rooms: StudioRoom[]
  doors: StudioDoor[]
  objects: StudioObject[]
}

export const nextId = (l: Pick<StudioLayout, 'rooms' | 'doors' | 'objects'>) =>
  [...l.rooms, ...l.doors, ...l.objects].reduce((max, x) => Math.max(max, x.id), 0) + 1

export interface Cell {
  // The floor or area drawn here, or '' for the lawn.
  floor: string
  // The wall style where a wall stands, and which of its two rows this is.
  wall: string
  row: number
}

export interface Grid {
  cells: Cell[]
  // Side walls by their left column and row: `${c},${r}` -> wall style.
  edges: Map<string, string>
}

export const cellAt = (grid: Grid, c: number, r: number): Cell | undefined =>
  c < 0 || r < 0 || c >= OFFICE_W || r >= OFFICE_H ? undefined : grid.cells[r * OFFICE_W + c]

// Rooms are laid down in order, so a later room covers an earlier one. Doors open walls last.
export function buildGrid(layout: Pick<StudioLayout, 'rooms' | 'doors'>): Grid {
  const cells: Cell[] = Array.from({ length: OFFICE_W * OFFICE_H }, () => ({ floor: '', wall: '', row: 0 }))
  const edges = new Map<string, string>()
  const grid = { cells, edges }

  for (const room of layout.rooms) {
    if (room.kind !== 'room') continue
    for (let r = room.y; r < room.y + room.h; r++) {
      for (let c = room.x; c < room.x + room.w; c++) {
        const cell = cellAt(grid, c, r)
        if (!cell) continue
        const top = r - room.y
        const bottom = r - (room.y + room.h - WALL_H)
        const row = top < WALL_H ? top : bottom
        cell.wall = row >= 0 ? room.wall : ''
        cell.row = Math.max(0, row)
        cell.floor = room.floor
      }
      for (let c = room.x + 1; c < room.x + room.w; c++) edges.delete(`${c},${r}`)
      edges.set(`${room.x},${r}`, room.wall)
      edges.set(`${room.x + room.w},${r}`, room.wall)
    }
  }

  for (const door of layout.doors) {
    if (door.side === 'v') {
      for (let r = door.y; r < door.y + door.len; r++) edges.delete(`${door.x},${r}`)
      continue
    }
    for (let c = door.x; c < door.x + door.len; c++) {
      // The doorway takes the floor of the room above it, or else the one below.
      let floor = ''
      for (const r of [door.y - 1, door.y + WALL_H]) {
        const next = cellAt(grid, c, r)
        if (!floor && next && !next.wall) floor = next.floor
      }
      for (let r = door.y; r < door.y + WALL_H; r++) {
        const cell = cellAt(grid, c, r)
        if (!cell?.wall) continue
        cell.wall = ''
        if (floor) cell.floor = floor
        if (c > door.x) edges.delete(`${c},${r}`)
      }
    }
  }

  // Areas only recolour the floor or the lawn, so their order against rooms does not matter.
  for (const area of layout.rooms) {
    if (area.kind !== 'area') continue
    for (let r = area.y; r < area.y + area.h; r++) {
      for (let c = area.x; c < area.x + area.w; c++) {
        const cell = cellAt(grid, c, r)
        if (cell && !cell.wall) cell.floor = area.floor
      }
    }
  }
  return grid
}

// One picture in the office, at its place and depth in game pixels.
export interface Sprite {
  objectId: number
  frame: string
  x: number
  y: number
  depth: number
  as?: Part['as']
  dir: ChairDir
}

export interface Place {
  id: string
  label: string
  meeting: boolean
  x: number
  y: number
  w: number
  h: number
}

export interface Office {
  width: number
  height: number
  grid: Grid
  sprites: Sprite[]
  // Everything you cannot walk through, except seats, which the game's chairs bring themselves.
  solids: Rect[]
  places: Place[]
  spawn: { x: number; y: number }
}

// The box of an object, in pixels.
export const boxOf = (o: StudioObject): Rect => ({ x: o.x * STEP, y: o.y * STEP, ...sizeOf(o) })

function objectSolid(o: StudioObject): Rect | null {
  const kind = kindById(o.k)
  if (kind?.layer !== 'floor' || !kind.base) return null
  const box = boxOf(o)
  return { x: box.x + (box.w - kind.base.w) / 2, y: box.y + box.h - kind.base.h - 4 - (kind.base.up ?? 0), w: kind.base.w, h: kind.base.h }
}

// Joins wall tiles into as few boxes as possible.
function wallSolids(grid: Grid): Rect[] {
  const out: Rect[] = []
  const open = new Map<string, Rect>()
  for (let r = 0; r < OFFICE_H; r++) {
    for (let c = 0; c < OFFICE_W; c++) {
      const start = c
      while (cellAt(grid, c, r)?.wall) c++
      if (c === start) continue
      const key = `${start},${c}`
      const above = open.get(key)
      if (above && above.y + above.h === r * TILE) above.h += TILE
      else {
        const rect = { x: start * TILE, y: r * TILE, w: (c - start) * TILE, h: TILE }
        out.push(rect)
        open.set(key, rect)
      }
    }
  }
  for (let c = 0; c <= OFFICE_W; c++) {
    let run: Rect | null = null
    for (let r = 0; r < OFFICE_H; r++) {
      if (!grid.edges.has(`${c},${r}`)) {
        run = null
      } else if (run) {
        run.h += TILE
      } else {
        run = { x: c * TILE - 4, y: r * TILE, w: 8, h: TILE }
        out.push(run)
      }
    }
  }
  return out
}

export function buildOffice(layout: StudioLayout): Office {
  const width = OFFICE_W * TILE
  const height = OFFICE_H * TILE
  const grid = buildGrid(layout)
  const solids = [
    ...wallSolids(grid),
    { x: -TILE, y: -TILE, w: width + 2 * TILE, h: TILE },
    { x: -TILE, y: height, w: width + 2 * TILE, h: TILE },
    { x: -TILE, y: 0, w: TILE, h: height },
    { x: width, y: 0, w: TILE, h: height },
  ]
  const sprites: Sprite[] = []
  const standing: { box: Rect; depth: number; seat: boolean }[] = []
  const later: StudioObject[] = []

  const add = (o: StudioObject, depth: number) => {
    for (const p of partsOf(o)) {
      const y = o.y * STEP + p.dy
      sprites.push({
        objectId: o.id,
        frame: p.frame,
        x: o.x * STEP + p.dx,
        y,
        // The game sorts a chair by its middle, because people are drawn in front of or behind it.
        depth: p.as === 'seat' ? y + FRAMES[p.frame][3] / 2 : depth,
        as: p.as,
        dir: p.dir ?? dirOf(o),
      })
    }
  }

  for (const o of layout.objects) {
    const kind = kindById(o.k)
    if (!kind) continue
    const box = boxOf(o)
    if (kind.layer === 'top') later.push(o)
    else if (kind.layer === 'flat') add(o, 0)
    else if (kind.layer === 'wall') add(o, 1)
    else {
      // A person's picture reaches 24 pixels below its middle, so this puts them behind or in front.
      const depth = box.y + box.h - (kind.base?.up ?? 0) - 28
      add(o, depth)
      standing.push({ box, depth, seat: kind.category === 'seats' })
      const solid = objectSolid(o)
      if (solid) solids.push(solid)
    }
  }
  // Things on a table are drawn just over whatever they stand on. A chair pushed under the table does
  // not count: it stands further forward, and would lift them over the people at the table.
  for (const o of later) {
    const box = boxOf(o)
    const x = box.x + box.w / 2
    const y = box.y + box.h * 0.7
    const here = standing.filter((s) => x >= s.box.x && x <= s.box.x + s.box.w && y >= s.box.y && y <= s.box.y + s.box.h)
    const tables = here.filter((s) => !s.seat)
    const under = tables.length ? tables : here
    add(o, under.length ? Math.max(...under.map((s) => s.depth)) + 0.5 : box.y + box.h - 28)
  }
  sprites.sort((a, b) => a.depth - b.depth)

  const places = layout.rooms
    .filter((room) => room.name)
    .map((room) => {
      const wall = room.kind === 'room' ? WALL_H : 0
      return {
        id: `room-${room.id}`,
        label: room.name,
        meeting: !!room.meeting,
        x: room.x * TILE,
        y: (room.y + wall) * TILE,
        w: room.w * TILE,
        h: (room.h - 2 * wall) * TILE,
      }
    })
    // Smaller places first: a carpet inside a hall is the better answer to "where are they?"
    .sort((a, b) => a.w * a.h - b.w * b.h)

  return { width, height, grid, sprites, solids, places, spawn: { x: layout.spawn.c * TILE + 16, y: layout.spawn.r * TILE + 4 } }
}

// ─── Checks ──────────────────────────────────────────────────────────────────

const seatSolid = (s: Sprite): Rect => ({ x: s.x, y: s.y + 34, w: 32, h: 26 })

// Whether someone can stand with their middle at x, y. The feet box is the one the game uses.
function canStand(blocked: Rect[], x: number, y: number) {
  return !blocked.some((b) => x - 8 < b.x + b.w && x + 8 > b.x && y + 14 < b.y + b.h && y + 24 > b.y)
}

export function spawnIsFree(office: Office) {
  const blocked = [...office.solids, ...office.sprites.filter((s) => s.as === 'seat').map(seatSolid)]
  return canStand(blocked, office.spawn.x, office.spawn.y)
}

// Names of walled rooms nobody can walk into from the start point.
export function closedRooms(layout: StudioLayout, office: Office): string[] {
  const blocked = [...office.solids, ...office.sprites.filter((s) => s.as === 'seat').map(seatSolid)]
  const step = 16
  const cols = office.width / step
  const rows = office.height / step
  // Marks blocked spots once, instead of testing every box at every spot.
  const wall = new Uint8Array(cols * rows)
  for (const b of blocked) {
    for (let r = Math.max(0, Math.ceil((b.y - 24) / step)); r * step < b.y + b.h - 14 && r < rows; r++) {
      for (let c = Math.max(0, Math.ceil((b.x - 8) / step)); c * step < b.x + b.w + 8 && c < cols; c++) {
        if (r * step + 24 > b.y && c * step + 8 > b.x) wall[r * cols + c] = 1
      }
    }
  }
  const seen = new Uint8Array(cols * rows)
  const first = Math.round(office.spawn.y / step) * cols + Math.round(office.spawn.x / step)
  const queue = [first]
  seen[first] = 1
  while (queue.length) {
    const at = queue.pop()!
    const c = at % cols
    for (const [ok, next] of [[c > 0, at - 1], [c < cols - 1, at + 1], [at >= cols, at - cols], [at < cols * (rows - 1), at + cols]] as const) {
      if (ok && !seen[next] && !wall[next]) {
        seen[next] = 1
        queue.push(next)
      }
    }
  }
  return layout.rooms
    .filter((room) => room.kind === 'room')
    .filter((room) => {
      for (let r = (room.y + WALL_H) * 2; r < (room.y + room.h - WALL_H) * 2 - 1; r++) {
        for (let c = room.x * 2 + 1; c < (room.x + room.w) * 2; c++) if (seen[r * cols + c]) return false
      }
      return true
    })
    .map((room) => room.name || 'A room')
}

export function isStudioLayout(value: unknown): value is StudioLayout {
  const v = value as StudioLayout | null
  return !!v && v.version === 2 && Array.isArray(v.rooms) && Array.isArray(v.doors) && Array.isArray(v.objects) && !!v.spawn
}

export function countAs(layout: StudioLayout, as: Part['as']) {
  return layout.objects.reduce((n, o) => n + partsOf(o).filter((p) => p.as === as).length, 0)
}
