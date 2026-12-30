// An office made in the Studio (client/src/studio/layout.ts): rooms, doorways and objects on a lawn.
// It is checked here so a bad or oversized save is refused, not loaded. Keep the limits in step.

const WIDTH = 64
const HEIGHT = 48
const STEPS = 4 // Objects are placed in quarters of a tile.
const MAX_ROOMS = 80
const MAX_DOORS = 120
const MAX_OBJECTS = 800
const MAX_NAME = 40
// What one office can connect (match.ts).
const MAX_COMPUTERS = 32
const MAX_WHITEBOARDS = 8
const DIRECTIONS = ['up', 'down', 'left', 'right']
// Names of furniture, colours and floors. The client ignores names it does not know.
const WORD = /^[a-z0-9-]{1,32}$/

interface Room { id: number; kind: 'room' | 'area'; name: string; meeting?: boolean; x: number; y: number; w: number; h: number; floor: string; wall: string }
interface Door { id: number; side: 'h' | 'v'; x: number; y: number; len: number }
interface Thing { id: number; k: string; s?: string; d?: string; x: number; y: number }

export interface StudioLayoutData {
  version: 2
  width: number
  height: number
  spawn: { c: number; r: number }
  rooms: Room[]
  doors: Door[]
  objects: Thing[]
}

function whole(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
}

function word(v: unknown): v is string {
  return typeof v === 'string' && WORD.test(v)
}

function list<T>(v: unknown, max: number, what: string): T[] {
  if (!Array.isArray(v)) throw new Error('The ' + what + ' are missing')
  if (v.length > max) throw new Error('There are too many ' + what)
  for (const item of v) if (!item || typeof item !== 'object') throw new Error('One of the ' + what + ' cannot be read')
  return v as T[]
}

// Throws with a short message if the office is not one the game can load.
export function validateStudioLayout(value: unknown): StudioLayoutData {
  const data = value as StudioLayoutData
  if (data.width !== WIDTH || data.height !== HEIGHT) throw new Error('The layout has the wrong size')
  const spawn = data.spawn
  if (!spawn || !whole(spawn.c, 0, WIDTH - 1) || !whole(spawn.r, 0, HEIGHT - 1)) throw new Error('The start point is outside the office')

  const ids: Record<string, boolean> = {}
  const id = (v: unknown): number => {
    if (!whole(v, 1, 1e9) || ids[String(v)]) throw new Error('Two parts of the office share a number')
    ids[String(v)] = true
    return v
  }

  const rooms = list<Room>(data.rooms, MAX_ROOMS, 'rooms').map((r): Room => {
    if (r.kind !== 'room' && r.kind !== 'area') throw new Error('A room has an unknown type')
    const smallW = r.kind === 'room' ? 3 : 1
    const smallH = r.kind === 'room' ? 5 : 1
    if (!whole(r.x, 0, WIDTH) || !whole(r.y, 0, HEIGHT) || !whole(r.w, smallW, WIDTH - r.x) || !whole(r.h, smallH, HEIGHT - r.y)) {
      throw new Error('A room is outside the office or too small')
    }
    if (typeof r.name !== 'string' || r.name.length > MAX_NAME) throw new Error('A room name is too long')
    if (!word(r.floor) || !word(r.wall)) throw new Error('A room has an unknown floor or wall')
    return { id: id(r.id), kind: r.kind, name: r.name, ...(r.meeting === true ? { meeting: true } : {}), x: r.x, y: r.y, w: r.w, h: r.h, floor: r.floor, wall: r.wall }
  })

  const doors = list<Door>(data.doors, MAX_DOORS, 'doorways').map((d): Door => {
    if (d.side !== 'h' && d.side !== 'v') throw new Error('A doorway has an unknown type')
    if (!whole(d.x, 0, WIDTH) || !whole(d.y, 0, HEIGHT) || !whole(d.len, 1, 8)) throw new Error('A doorway is outside the office')
    return { id: id(d.id), side: d.side, x: d.x, y: d.y, len: d.len }
  })

  let computers = 0
  let whiteboards = 0
  const objects = list<Thing>(data.objects, MAX_OBJECTS, 'objects').map((o): Thing => {
    if (!word(o.k) || (o.s !== undefined && !word(o.s))) throw new Error('An object has an unknown type')
    if (o.d !== undefined && DIRECTIONS.indexOf(o.d) === -1) throw new Error('An object has an unknown direction')
    if (!whole(o.x, 0, WIDTH * STEPS) || !whole(o.y, 0, HEIGHT * STEPS)) throw new Error('An object is outside the office')
    if (o.k === 'computer') computers++
    if (o.k === 'whiteboard') whiteboards++
    return { id: id(o.id), k: o.k, ...(o.s !== undefined ? { s: o.s } : {}), ...(o.d !== undefined ? { d: o.d } : {}), x: o.x, y: o.y }
  })
  if (computers > MAX_COMPUTERS) throw new Error('An office connects up to ' + MAX_COMPUTERS + ' computers')
  if (whiteboards > MAX_WHITEBOARDS) throw new Error('An office connects up to ' + MAX_WHITEBOARDS + ' whiteboards')

  return { version: 2, width: WIDTH, height: HEIGHT, spawn: { c: spawn.c, r: spawn.r }, rooms, doors, objects }
}
