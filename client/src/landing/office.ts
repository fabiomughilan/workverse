import type { ChairDir } from '../maps/teamLayout'
import { buildWalkGrid, type Point, type Rect } from '../utils/pathfinding'
import { STUDIO_ATLAS } from '../studio/catalog'
import { buildOffice, cellAt, OFFICE_H, OFFICE_W, STEP, TILE, type Sprite, type StudioLayout } from '../studio/layout'
import { drawSprite, groundCanvas } from '../studio/render'

// The little office on the landing page. It uses the game's own layout, art and walking code,
// so what visitors see is what they get.

// Where the building stands on the lawn, in tiles.
const C = 14
const R = 10
const COLS = 29
const ROWS = 14
const X = C * TILE
const Y = R * TILE
export const BUILDING: Rect = { x: X, y: Y, w: COLS * TILE, h: ROWS * TILE }
export const MIDDLE = X + BUILDING.w / 2

export type PersonId = 'adam' | 'ash' | 'lucy' | 'nancy' | 'you'
const SHEETS: Record<PersonId, string> = { adam: 'adam', ash: 'ash', lucy: 'lucy', nancy: 'nancy', you: 'ash' }
export const NAMES: Record<PersonId, string> = { adam: 'Adam', ash: 'Ash', lucy: 'Lucy', nancy: 'Nancy', you: 'You' }

export type Status = 'free' | 'busy' | 'meeting' | 'dnd'
const DOTS: Record<Status, string> = { free: '#2ecc71', busy: '#e74c3c', meeting: '#f39c12', dnd: '#8e44ad' }

type Obj = [k: string, x: number, y: number, s?: string, d?: ChairDir]

// Everything inside, in pixels from the building's corner.
const INSIDE: Obj[] = [
  // Meeting room
  ['window', 24, 14], ['whiteboard', 112, 0, '2'], ['window', 208, 14], ['plant-bushy', 4, 44], ['plant-bushy', 252, 44],
  ['chair', 80, 108, 'red', 'down'], ['chair', 128, 108, 'red', 'down'], ['chair', 176, 108, 'red', 'down'],
  ['meeting-table', 56, 152, 'white'], ['meeting-table', 144, 152, 'white'], ['laptop', 128, 160],
  ['chair', 24, 148, 'red', 'right'], ['chair', 232, 148, 'red', 'left'],
  ['chair', 80, 208, 'red', 'up'], ['chair', 128, 208, 'red', 'up'], ['chair', 176, 208, 'red', 'up'],
  ['window-wide', 24, 400], ['window-wide', 176, 400],
  // Desks: Lucy, Nancy, you, Adam
  ['window-wide', 304, 14], ['clock', 416, 22], ['noticeboard', 448, 20], ['window-wide', 520, 14],
  ['desk', 312, 104, 'white'], ['computer', 320, 88, '1'], ['chair', 352, 128, 'orange', 'up'],
  ['desk', 536, 104, 'white'], ['computer', 544, 88, '4'], ['chair', 576, 128, 'teal', 'up'],
  ['desk', 312, 232, 'white'], ['computer', 320, 216, '4'], ['chair', 352, 256, 'blue', 'up'],
  ['desk', 536, 232, 'white'], ['computer', 544, 216, '0'], ['chair', 576, 256, 'grey', 'up'],
  ['ficus', 460, 52], ['mat', 456, 352, 'green'],
  ['window-wide', 320, 400], ['window-wide', 536, 400],
  // Kitchen and lounge
  ['coffee-machine', 680, 20], ['water', 732, 32], ['window-wide', 776, 14], ['fern', 888, 48],
  ['lounge-table', 752, 216], ['armchair', 696, 176, 'slate', 'right'], ['floor-lamp', 880, 128, 'yellow'],
  ['cat', 704, 284, 'orange'], ['window-wide', 696, 400], ['window-wide', 808, 400],
]
const SOFA: Obj = ['sofa', 752, 136, 'coral', 'down']
// Where the sofa goes when somebody moves it.
const SOFA_MOVE = { x: 0, y: 120 }

const OUTSIDE: Obj[] = [
  ['tree-oak', -120, 60], ['tree-birch', -210, 190], ['pine', -96, 250], ['bush', -80, 372, 'green'], ['tree-maple', -260, 380], ['tree-oak', -150, 470],
  ['tree-blossom', 960, 90], ['pine', 1066, 40], ['bush', 948, 300, 'rose'], ['tree-oak', 1030, 220], ['tree-birch', 1130, 330], ['tree-blossom', 1000, 440],
  ['lamp-post', 408, 480], ['lamp-post', 528, 480], ['bush', 330, 464, 'green'], ['bush', 566, 464, 'green'],
  ['bench', 220, 500, 'light'], ['flower-bed', 640, 472, 'warm'], ['flower-bed', 730, 472, 'cool'], ['tree-autumn', 60, 470], ['pine-small', 850, 480],
]

let nextObject = 100
const place = ([k, x, y, s, d]: Obj) => ({
  id: nextObject++, k, x: Math.round((X + x) / STEP), y: Math.round((Y + y) / STEP), ...(s ? { s } : {}), ...(d ? { d } : {}),
})

const SOFA_ID = 99
function layoutWith(floor: string): StudioLayout {
  nextObject = 100
  const room = (id: number, name: string, x: number, w: number, style: string, wall: string, meeting = false) =>
    ({ id, kind: 'room' as const, name, meeting, x: C + x, y: R, w, h: ROWS, floor: style, wall })
  return {
    version: 2, width: OFFICE_W, height: OFFICE_H, spawn: { c: C + 15, r: R + 16 },
    rooms: [
      room(1, 'Meeting room', 0, 9, 'carpet-blue', 'violet', true),
      room(2, 'Kitchen', 21, 8, floor, 'sage'),
      room(3, 'Office', 9, 12, 'wood-sand', 'slate'),
      { id: 4, kind: 'area', name: '', x: C + 14, y: R + ROWS, w: 2, h: 7, floor: 'stone', wall: 'slate' },
    ],
    doors: [
      { id: 5, side: 'v', x: C + 9, y: R + 10, len: 2 },
      { id: 6, side: 'v', x: C + 21, y: R + 10, len: 2 },
      { id: 7, side: 'h', x: C + 14, y: R + 12, len: 2 },
    ],
    objects: [...INSIDE.map(place), ...OUTSIDE.map(place), { ...place(SOFA), id: SOFA_ID }],
  }
}

export interface Lamp {
  id: string
  x: number
  y: number
  r: number
  // How strongly it lights the room, 0 to 1.
  power: number
}

const at = (x: number, y: number): Point => ({ x: X + x, y: Y + y })
export const LAMPS: Lamp[] = [
  { id: 'lucy', ...at(368, 116), r: 150, power: 1 },
  { id: 'nancy', ...at(592, 116), r: 130, power: 0.9 },
  { id: 'you', ...at(368, 244), r: 120, power: 0.8 },
  { id: 'adam', ...at(592, 244), r: 130, power: 0.9 },
  { id: 'lounge', ...at(894, 150), r: 160, power: 0.95 },
  { id: 'meeting', ...at(144, 150), r: 170, power: 0.9 },
  { id: 'path', ...at(420, 492), r: 90, power: 0.8 },
  { id: 'path', ...at(540, 492), r: 90, power: 0.8 },
]

// A place someone can be: a spot on the floor, or a chair.
export interface Spot extends Point {
  face: ChairDir
  seat?: Sprite
}

export interface World {
  atlas: HTMLImageElement
  people: Record<string, HTMLImageElement>
  ground: HTMLCanvasElement
  sprites: (Sprite & { outside: boolean; sofa: boolean })[]
  walk: ReturnType<typeof buildWalkGrid>
  spots: Record<string, Spot>
  floor: string
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image()
    image.onload = () => done(image)
    image.onerror = () => fail(new Error(`Could not load ${src}`))
    image.src = src
  })

// The renderer paints a lawn behind the office. Here the page itself is the lawn, so it is cut away.
function groundWithoutLawn(layout: StudioLayout) {
  const { grid } = buildOffice(layout)
  const canvas = groundCanvas(grid)
  const ctx = canvas.getContext('2d')!
  for (let r = 0; r < OFFICE_H; r++) {
    for (let c = 0; c < OFFICE_W; c++) {
      const cell = cellAt(grid, c, r)!
      if (cell.floor || cell.wall) continue
      // Side walls are drawn half over the tile beside them.
      const left = grid.edges.has(`${c},${r}`) ? 4 : 0
      const right = grid.edges.has(`${c + 1},${r}`) ? 4 : 0
      ctx.clearRect(c * TILE + left, r * TILE, TILE - left - right, TILE)
    }
  }
  return canvas
}

let world: Promise<World> | null = null
export function loadWorld() {
  world ??= (async () => {
    const [atlas, ...sheets] = await Promise.all([STUDIO_ATLAS, ...['adam', 'ash', 'lucy', 'nancy'].map((n) => `assets/character/${n}.png`)].map((s) => load(`/${s}`)))
    const layout = layoutWith('wood-peach')
    const office = buildOffice(layout)
    const inside = (s: Sprite) => s.x >= X - 8 && s.x < X + BUILDING.w && s.y >= Y - 40 && s.y < Y + BUILDING.h
    const sprites = office.sprites.map((s) => ({ ...s, outside: !inside(s), sofa: s.objectId === SOFA_ID }))
    const seats = office.sprites.filter((s) => s.as === 'seat')
    const seat = (x: number, y: number): Spot => {
      const s = seats.find((q) => Math.abs(q.x - (X + x)) < 5 && Math.abs(q.y - (Y + y)) < 5)
      if (!s) throw new Error(`No chair at ${x}, ${y}`)
      return { x: s.x + 16, y: s.y + 32, face: s.dir, seat: s }
    }
    const spot = (x: number, y: number, face: ChairDir): Spot => ({ ...at(x, y), face })
    return {
      atlas,
      people: { adam: sheets[0], ash: sheets[1], lucy: sheets[2], nancy: sheets[3] },
      ground: groundWithoutLawn(layout),
      sprites,
      walk: buildWalkGrid(office.width, office.height, [...office.solids, ...seats.map((s) => ({ x: s.x, y: s.y + 34, w: 32, h: 26 }))]),
      spots: {
        lucy: seat(352, 128), nancy: seat(576, 128), you: seat(352, 256), adam: seat(576, 256),
        meetLeft: seat(80, 208), meetRight: seat(176, 208), meetHead: seat(232, 148), meetTop: seat(128, 108),
        sofa: seat(784, 136),
        coffee: spot(704, 92, 'up'), kitchen: spot(760, 100, 'left'), door: spot(480, 340, 'up'), path: spot(480, 560, 'up'),
        besideLucy: spot(432, 164, 'left'), besideNancy: spot(544, 164, 'right'), board: spot(144, 76, 'up'),
        away: spot(480, 900, 'up'), awayLeft: spot(420, 900, 'up'), awayRight: spot(540, 900, 'up'),
      },
      floor: 'wood-peach',
    }
  })()
  return world
}

// Lays another floor in the kitchen. Every office on the page shows it.
export function setFloor(w: World, floor: string) {
  if (w.floor === floor) return
  w.floor = floor
  w.ground = groundWithoutLawn(layoutWith(floor))
}

// ─── Walking ─────────────────────────────────────────────────────────────────

const CELL = 8
function nearestFree(w: World, p: Point) {
  const { cols, rows, blocked } = w.walk
  const c0 = Math.round(p.x / CELL)
  const r0 = Math.round(p.y / CELL)
  let best = -1
  let bestD = Infinity
  for (let r = Math.max(0, r0 - 12); r <= Math.min(rows - 1, r0 + 12); r++) {
    for (let c = Math.max(0, c0 - 12); c <= Math.min(cols - 1, c0 + 12); c++) {
      if (blocked[r * cols + c]) continue
      const d = (c - p.x / CELL) ** 2 + (r - p.y / CELL) ** 2
      if (d < bestD) [best, bestD] = [r * cols + c, d]
    }
  }
  return best
}

// The corner points of the shortest walk between two places. Empty when there is no way.
export function route(w: World, from: Point, to: Point): Point[] {
  const { cols, rows, blocked } = w.walk
  const start = nearestFree(w, from)
  const goal = nearestFree(w, to)
  if (start < 0 || goal < 0) return []
  // Searched from the goal, so the steps come out in walking order.
  const next = new Int32Array(blocked.length).fill(-1)
  next[goal] = goal
  const queue = [goal]
  for (let head = 0; head < queue.length && next[start] < 0; head++) {
    const i = queue[head]
    const c = i % cols
    for (const n of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols < cols * rows ? i + cols : -1]) {
      if (n < 0 || blocked[n] || next[n] >= 0) continue
      next[n] = i
      queue.push(n)
    }
  }
  if (next[start] < 0) return []
  const cells = [start]
  while (cells[cells.length - 1] !== goal) cells.push(next[cells[cells.length - 1]])
  return cells
    .filter((cell, k) => k === 0 || k === cells.length - 1 || cells[k + 1] - cell !== cell - cells[k - 1])
    .map((cell) => ({ x: (cell % cols) * CELL, y: Math.floor(cell / cols) * CELL }))
}

export const canStand = (w: World, x: number, y: number) => !w.walk.blocked[Math.round(y / CELL) * w.walk.cols + Math.round(x / CELL)]

export class Person {
  x = 0
  y = 0
  dir: ChairDir = 'down'
  moving = false
  seat: Sprite | null = null
  status: Status = 'free'
  tag = 0
  wave = 0
  private goal: Spot | null = null
  private path: Point[] = []
  private readonly phase = Math.random() * 6

  constructor(readonly id: PersonId, readonly w: World, spot: Spot) {
    this.put(spot)
  }

  put(spot: Spot) {
    this.goal = spot
    this.path = []
    this.moving = false
    this.x = spot.x
    this.y = spot.y
    this.dir = spot.face
    this.seat = spot.seat ?? null
  }

  // Go somewhere. Asking again for the same place changes nothing, so scenes can ask every frame.
  go(spot: Spot, now = false) {
    if (this.goal === spot) return
    if (now) return this.put(spot)
    this.goal = spot
    this.seat = null
    this.path = route(this.w, this, spot)
    if (!this.path.length) this.put(spot)
    else this.moving = true
  }

  // Walk one step by hand, for the keyboard.
  nudge(dx: number, dy: number, dt: number) {
    this.goal = null
    this.path = []
    this.seat = null
    this.moving = !!(dx || dy)
    if (!this.moving) return
    this.dir = dx ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
    const far = (150 * dt) / Math.hypot(dx, dy)
    if (canStand(this.w, this.x + dx * far, this.y)) this.x += dx * far
    if (canStand(this.w, this.x, this.y + dy * far)) this.y += dy * far
  }

  get there() {
    return !this.moving
  }

  // Moving by hand, with no route left to follow.
  get isIdle() {
    return !this.path.length
  }

  step(dt: number) {
    let left = 150 * dt
    while (left > 0 && this.path.length) {
      const [to] = this.path
      const d = Math.hypot(to.x - this.x, to.y - this.y)
      if (Math.abs(to.x - this.x) > Math.abs(to.y - this.y)) this.dir = to.x < this.x ? 'left' : 'right'
      else if (d > 0.5) this.dir = to.y < this.y ? 'up' : 'down'
      if (d > left) {
        this.x += ((to.x - this.x) / d) * left
        this.y += ((to.y - this.y) / d) * left
        return
      }
      this.x = to.x
      this.y = to.y
      left -= d
      this.path.shift()
      if (!this.path.length && this.goal) {
        this.moving = false
        if (this.goal.seat) this.put(this.goal)
        else this.dir = this.goal.face
      }
    }
  }

  // The picture for this moment, its top left corner, and its depth among the furniture.
  look(time: number) {
    const turn = { right: 0, up: 6, left: 12, down: 18 }[this.dir]
    if (this.seat) {
      // The game draws people behind a chair's back. Here they sit in front of it, so you can see who it is.
      const [dx, dy, depth] = { up: [0, -3, 1], down: [0, 3, 1], left: [0, -8, 10], right: [0, -8, 10] }[this.dir]
      // A small breath every few seconds.
      const breath = Math.sin(time * 1.5 + this.phase) > 0.55 ? 1 : 0
      return { frame: { down: 48, left: 49, right: 50, up: 51 }[this.dir], x: this.x - 16 + dx, y: this.y - 24 + dy + breath, depth: this.seat.depth + depth }
    }
    const frame = this.moving ? 24 + turn + (Math.floor(time * 13) % 6) : turn + (Math.floor(time * 8 + this.phase) % 6)
    return { frame, x: this.x - 16, y: this.y - 24, depth: this.y }
  }
}

// ─── Drawing ─────────────────────────────────────────────────────────────────

export interface Shot {
  // The world point in the middle of the picture, and screen pixels per world pixel.
  x: number
  y: number
  k: number
  night: number
  dusk: number
  lamps: Record<string, number>
  people: Person[]
  // 0 to 1 as the office is laid piece by piece. 1 is a finished office.
  laid?: number
  sofa?: number
  // Points at the free chair.
  free?: number
}

// The office is laid in this many pieces, one for each invite.
export const PIECES = { cols: 11, rows: 8 }
export const LAID_FROM = 0.16
// When piece i lands, from 0 to 1. They land from the door outward, a little unevenly.
export function landsAt(i: number) {
  const c = i % PIECES.cols
  const r = Math.floor(i / PIECES.cols)
  const far = Math.hypot((c - 5) / 6, (7 - r) / 8) / 1.4
  const n = Math.sin(i * 91.7) * 43758.5
  return LAID_FROM + (far * 0.8 + (n - Math.floor(n)) * 0.2) * 0.5
}

const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

const DARK = 8
export class Painter {
  readonly ctx: CanvasRenderingContext2D
  private readonly dark = document.createElement('canvas')
  private darkKey = ''

  constructor(readonly canvas: HTMLCanvasElement, readonly w: World) {
    this.ctx = canvas.getContext('2d')!
    this.dark.width = (OFFICE_W * TILE) / DARK
    this.dark.height = (OFFICE_H * TILE) / DARK
  }

  // Darkness over the whole place with soft holes where lamps are lit.
  private paintDark(night: number, lamps: Record<string, number>) {
    const key = `${night.toFixed(2)} ${LAMPS.map((l) => (lamps[l.id] ?? 0).toFixed(2)).join()}`
    if (key === this.darkKey) return
    this.darkKey = key
    const ctx = this.dark.getContext('2d')!
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, this.dark.width, this.dark.height)
    ctx.fillStyle = `rgba(12, 26, 54, ${0.74 * night})`
    ctx.fillRect(0, 0, this.dark.width, this.dark.height)
    ctx.globalCompositeOperation = 'destination-out'
    for (const l of LAMPS) {
      const on = (lamps[l.id] ?? 0) * l.power
      if (!on) continue
      const g = ctx.createRadialGradient(l.x / DARK, l.y / DARK, 0, l.x / DARK, l.y / DARK, l.r / DARK)
      g.addColorStop(0, `rgba(0,0,0,${on})`)
      g.addColorStop(0.45, `rgba(0,0,0,${on * 0.62})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, this.dark.width, this.dark.height)
    }
  }

  draw(shot: Shot, time: number, width: number, height: number, dpr: number) {
    const { canvas, ctx, w } = this
    const W = Math.round(width * dpr)
    const H = Math.round(height * dpr)
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W
      canvas.height = H
    }
    const k = shot.k * dpr
    // Whole device pixels, so the art stays sharp while the camera moves.
    const ox = Math.round(W / 2 - shot.x * k)
    const oy = Math.round(H / 2 - shot.y * k)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, W, H)
    ctx.imageSmoothingEnabled = false
    ctx.setTransform(k, 0, 0, k, ox, oy)

    const laid = shot.laid ?? 1
    const around = laid >= 1 ? 1 : Math.max(0, Math.min(1, (laid - 0.76) / 0.12))
    const world: Rect = { x: -ox / k, y: -oy / k, w: W / k, h: H / k }

    // Tufts of grass, everywhere you can see.
    ctx.fillStyle = `rgba(20, 70, 50, ${0.13 * around})`
    if (around) {
      for (let r = Math.floor(world.y / TILE); r <= (world.y + world.h) / TILE; r++) {
        for (let c = Math.floor(world.x / TILE); c <= (world.x + world.w) / TILE; c++) {
          if (hash(c, r) < 0.88) continue
          const x = c * TILE + Math.floor(hash(r, c) * 10) * 2
          const y = r * TILE + Math.floor(hash(c + 3, r) * 12) * 2
          for (const [dx, h] of [[0, 4], [4, 6], [8, 4]]) ctx.fillRect(x + dx, y + 6 - h, 2, h)
        }
      }
    }

    const pieces = new Path2D()
    if (laid < 1) {
      const pw = BUILDING.w / PIECES.cols
      const ph = BUILDING.h / PIECES.rows
      for (let i = 0; i < PIECES.cols * PIECES.rows; i++) {
        if (laid < landsAt(i) + 0.05) continue
        const c = i % PIECES.cols
        const r = Math.floor(i / PIECES.cols)
        // Outer pieces reach a little further, for wall tops and the outline.
        pieces.rect(BUILDING.x + c * pw - (c ? 0 : 6), BUILDING.y + r * ph - (r ? 0 : 6), pw + (c === 0 || c === PIECES.cols - 1 ? 6 : 0.5), ph + (r === 0 ? 6 : 0.5))
      }
    }
    // Draws inside the building (as far as it is laid), then outside it.
    const both = (paint: (outside: boolean) => void) => {
      if (laid >= 1) {
        paint(false)
        paint(true)
        return
      }
      ctx.save()
      ctx.clip(pieces)
      paint(false)
      ctx.restore()
      if (!around) return
      ctx.save()
      ctx.globalAlpha = around
      const rest = new Path2D()
      rest.rect(world.x, world.y, world.w, world.h)
      rest.rect(BUILDING.x - 6, BUILDING.y - 6, BUILDING.w + 12, BUILDING.h + 6)
      ctx.clip(rest, 'evenodd')
      paint(true)
      ctx.restore()
    }

    if (laid >= 1) ctx.drawImage(w.ground, 0, 0)
    else both(() => ctx.drawImage(w.ground, 0, 0))

    const move = shot.sofa ?? 0
    const people = around >= 1 ? shot.people.map((p) => ({ p, ...p.look(time) })) : []
    both((outside) => {
      const things = w.sprites.filter((s) => s.outside === outside)
      const list: { depth: number; draw: () => void }[] = things.map((s) => {
        const dy = s.sofa ? move * SOFA_MOVE.y : 0
        const lift = s.sofa ? Math.sin(move * Math.PI) * 10 : 0
        return { depth: s.depth + dy, draw: () => drawSprite(ctx, w.atlas, { frame: s.frame, x: s.x, y: s.y + dy - lift }) }
      })
      if (!outside || laid >= 1) {
        for (const q of people) {
          const out = q.p.y > BUILDING.y + BUILDING.h - 10
          if (out !== outside) continue
          list.push({ depth: q.depth, draw: () => ctx.drawImage(w.people[SHEETS[q.p.id]], q.frame * 32, 0, 32, 48, q.x, q.y, 32, 48) })
        }
      }
      list.sort((a, b) => a.depth - b.depth).forEach((q) => q.draw())
    })

    // Light. It only lands on what is drawn, because the lawn is the page's own colour.
    if (shot.night > 0.01) {
      this.paintDark(shot.night, shot.lamps)
      ctx.globalCompositeOperation = 'source-atop'
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(this.dark, 0, 0, OFFICE_W * TILE, OFFICE_H * TILE)
      ctx.globalCompositeOperation = 'lighter'
      for (const l of LAMPS) {
        const on = (shot.lamps[l.id] ?? 0) * shot.night
        if (on < 0.02) continue
        const flicker = 1 + Math.sin(time * 2.3 + l.x) * 0.05 + Math.sin(time * 7.1 + l.y) * 0.02
        const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 1.15)
        g.addColorStop(0, `rgba(255, 190, 96, ${0.3 * on * flicker})`)
        g.addColorStop(0.5, `rgba(255, 160, 70, ${0.09 * on * flicker})`)
        g.addColorStop(1, 'rgba(255, 150, 60, 0)')
        ctx.fillStyle = g
        ctx.fillRect(l.x - l.r * 1.2, l.y - l.r * 1.2, l.r * 2.4, l.r * 2.4)
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    if (shot.dusk > 0.01) {
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = `rgba(255, 128, 48, ${0.2 * shot.dusk})`
      ctx.fillRect(world.x, world.y, world.w, world.h)
      ctx.globalCompositeOperation = 'source-over'
    }

    // The free chair.
    if (shot.free) {
      const s = w.spots.you
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 84)
      g.addColorStop(0, `rgba(255, 226, 120, ${0.5 * shot.free})`)
      g.addColorStop(1, 'rgba(255, 226, 120, 0)')
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = g
      ctx.fillRect(s.x - 90, s.y - 90, 180, 180)
      ctx.globalCompositeOperation = 'source-over'
    }

    // Names, in screen pixels so they stay readable.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.textBaseline = 'middle'
    for (const { p, x, y } of people) {
      const sx = ox / dpr + (x + 16) * shot.k
      const sy = oy / dpr + (y + 6) * shot.k
      if (p.tag > 0.02) this.label(NAMES[p.id], DOTS[p.status], sx, sy - 14, p.tag)
      if (p.wave > 0.02) this.hello(sx, sy - 14 - 26 * p.tag, p.wave, time)
    }
    if (shot.free) {
      const s = w.spots.you
      const bob = Math.sin(time * 2.2) * 3
      this.pointer(ox / dpr + s.x * shot.k, oy / dpr + (s.y - 26) * shot.k + bob, shot.free)
    }
  }

  private label(text: string, dot: string, x: number, y: number, alpha: number) {
    const { ctx } = this
    ctx.globalAlpha = alpha
    ctx.font = '600 13px "Geist Variable", system-ui, sans-serif'
    const w = ctx.measureText(text).width + 32
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - 12, w, 24, 6)
    ctx.fill()
    ctx.fillStyle = dot
    ctx.beginPath()
    ctx.arc(x - w / 2 + 12, y, 4, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#17242c'
    ctx.textAlign = 'left'
    ctx.fillText(text, x - w / 2 + 22, y + 0.5)
    ctx.globalAlpha = 1
  }

  private hello(x: number, y: number, alpha: number, time: number) {
    const { ctx } = this
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y - 12 * alpha)
    ctx.rotate(Math.sin(time * 14) * 0.22)
    ctx.font = '22px system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('👋', 0, 0)
    ctx.restore()
  }

  private pointer(x: number, y: number, alpha: number) {
    const { ctx } = this
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#ffd35c'
    ctx.beginPath()
    ctx.roundRect(x - 29, y - 39, 58, 30, 6)
    ctx.moveTo(x - 9, y - 10)
    ctx.lineTo(x + 9, y - 10)
    ctx.lineTo(x, y)
    ctx.fill()
    ctx.fillStyle = '#12262b'
    ctx.font = '700 15px "Geist Variable", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Free', x, y - 23.5)
    ctx.globalAlpha = 1
  }
}
