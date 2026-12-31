// Finds a walking route around walls and furniture. Points are player positions: the
// centre of the 32x48 sprite, whose feet box is 16 wide and about 10 tall.

export interface Point {
  x: number
  y: number
}

export interface Rect extends Point {
  w: number
  h: number
}

export interface WalkGrid {
  cols: number
  rows: number
  blocked: Uint8Array
}

// Fine enough to find the narrow gaps between furniture that a player can squeeze through.
const STEP = 8
// Feet box relative to the player position, with a small gap so the walker does not scrape corners.
const GAP = 1
const FEET = { left: 8 + GAP, right: 8 + GAP, top: 14 - GAP, bottom: 24 + GAP }

// How far from the other person the walk stops: close enough to talk, without standing on them.
const STOP_MIN = 28
const STOP_MAX = 52
const STOP_STEPS = 8
const NEAREST_STEPS = 10

export function buildWalkGrid(width: number, height: number, solids: Rect[]): WalkGrid {
  const cols = Math.floor(width / STEP) + 1
  const rows = Math.floor(height / STEP) + 1
  const blocked = new Uint8Array(cols * rows)
  // Only grid points whose feet box overlaps a solid are blocked.
  const block = (s: Rect) => {
    const c0 = Math.max(0, Math.floor((s.x - FEET.right) / STEP) + 1)
    const c1 = Math.min(cols - 1, Math.ceil((s.x + s.w + FEET.left) / STEP) - 1)
    const r0 = Math.max(0, Math.floor((s.y - FEET.bottom) / STEP) + 1)
    const r1 = Math.min(rows - 1, Math.ceil((s.y + s.h - FEET.top) / STEP) - 1)
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) blocked[r * cols + c] = 1
  }
  solids.forEach(block)
  // Nobody walks off the map.
  block({ x: -STEP, y: -STEP, w: STEP, h: height + 2 * STEP })
  block({ x: width, y: -STEP, w: STEP, h: height + 2 * STEP })
  block({ x: -STEP, y: height, w: width + 2 * STEP, h: STEP })
  return { cols, rows, blocked }
}

function neighbours(grid: WalkGrid, i: number): number[] {
  const c = i % grid.cols
  const out: number[] = []
  if (c > 0) out.push(i - 1)
  if (c < grid.cols - 1) out.push(i + 1)
  if (i >= grid.cols) out.push(i - grid.cols)
  if (i < grid.cols * (grid.rows - 1)) out.push(i + grid.cols)
  return out.filter((n) => !grid.blocked[n])
}

const toPoint = (grid: WalkGrid, i: number): Point => ({
  x: (i % grid.cols) * STEP,
  y: Math.floor(i / grid.cols) * STEP,
})
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// A person on a chair can be over a blocked point, so routes use the closest free one.
function nearestFree(grid: WalkGrid, p: Point, steps = NEAREST_STEPS): number | null {
  let best: number | null = null
  let bestDistance = STEP * steps
  const c0 = Math.round(p.x / STEP)
  const r0 = Math.round(p.y / STEP)
  for (let r = Math.max(0, r0 - steps); r <= Math.min(grid.rows - 1, r0 + steps); r++) {
    for (let c = Math.max(0, c0 - steps); c <= Math.min(grid.cols - 1, c0 + steps); c++) {
      const i = r * grid.cols + c
      if (grid.blocked[i]) continue
      const d = distance(toPoint(grid, i), p)
      if (d < bestDistance) {
        best = i
        bestDistance = d
      }
    }
  }
  return best
}

// Points a few steps from the person. Counting steps, not only distance, keeps the walk
// from stopping on the other side of a wall.
function stopsNear(grid: WalkGrid, goal: number, to: Point): Set<number> {
  const seen = new Set([goal])
  const stops = new Set<number>()
  let edge = [goal]
  for (let step = 0; step <= STOP_STEPS; step++) {
    for (const i of edge) {
      const d = distance(toPoint(grid, i), to)
      if (d >= STOP_MIN && d <= STOP_MAX) stops.add(i)
    }
    const next: number[] = []
    for (const i of edge) {
      for (const n of neighbours(grid, i)) {
        if (seen.has(n)) continue
        seen.add(n)
        next.push(n)
      }
    }
    edge = next
  }
  return stops.size ? stops : new Set([goal])
}

// Where to stand for this floor tile, or null when something fills it.
export function standingSpot(grid: WalkGrid, tile: Point): Point | null {
  // The feet are below the middle of the picture, so standing at its top edge puts them in the middle.
  const spot = nearestFree(grid, { x: tile.x + 16, y: tile.y }, 2)
  return spot === null ? null : toPoint(grid, spot)
}

// The same as findPathBeside, for a route that ends on the spot itself.
export function findPathTo(grid: WalkGrid, from: Point, to: Point): Point[] | null {
  const goal = nearestFree(grid, to)
  return goal === null ? null : findRoute(grid, from, new Set([goal]))
}

// Corner points of the shortest route to a spot beside `to`. Empty when already there,
// null when there is no way through.
export function findPathBeside(grid: WalkGrid, from: Point, to: Point): Point[] | null {
  const goal = nearestFree(grid, to)
  return goal === null ? null : findRoute(grid, from, stopsNear(grid, goal, to))
}

function findRoute(grid: WalkGrid, from: Point, stops: Set<number>): Point[] | null {
  const start = nearestFree(grid, from)
  if (start === null) return null
  if (stops.has(start)) return []

  const cameFrom = new Map<number, number>([[start, -1]])
  const queue = [start]
  let end = -1
  for (let head = 0; head < queue.length && end < 0; head++) {
    for (const n of neighbours(grid, queue[head])) {
      if (cameFrom.has(n)) continue
      cameFrom.set(n, queue[head])
      if (stops.has(n)) {
        end = n
        break
      }
      queue.push(n)
    }
  }
  if (end < 0) return null

  const cells: number[] = []
  for (let i = end; i !== -1; i = cameFrom.get(i)!) cells.unshift(i)
  // Keep only the points where the direction changes.
  return cells
    .filter((cell, k) => k === 0 || k === cells.length - 1 || cells[k + 1] - cell !== cell - cells[k - 1])
    .map((cell) => toPoint(grid, cell))
}
