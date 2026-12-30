import { FRAMES } from './catalog'
import { Grid, OFFICE_H, OFFICE_W, Sprite, TILE, cellAt } from './layout'

// Draws floors, walls and the lawn. The Studio and the game both use this, so they look the same.
// Like the rest of the art, everything is drawn in blocks of 2 x 2 pixels.

type Pattern = 'wood' | 'carpet' | 'tile' | 'stripe' | 'stone' | 'grass' | 'diamond'
export interface Finish {
  id: string
  name: string
  color: string
}

export const FLOORS: (Finish & { pattern: Pattern })[] = [
  { id: 'wood-sand', name: 'Sand wood', color: '#f1e0cd', pattern: 'wood' },
  { id: 'wood-peach', name: 'Peach wood', color: '#f2d3b4', pattern: 'wood' },
  { id: 'wood-oak', name: 'Oak wood', color: '#d9b98f', pattern: 'wood' },
  { id: 'wood-walnut', name: 'Walnut wood', color: '#a57c5e', pattern: 'wood' },
  { id: 'carpet-blue', name: 'Blue carpet', color: '#8f97d6', pattern: 'carpet' },
  { id: 'carpet-grey', name: 'Grey carpet', color: '#b4bac4', pattern: 'carpet' },
  { id: 'carpet-green', name: 'Green carpet', color: '#9cc3a6', pattern: 'carpet' },
  { id: 'carpet-rose', name: 'Rose carpet', color: '#dba6ae', pattern: 'carpet' },
  { id: 'stripe-slate', name: 'Slate stripes', color: '#a3afb1', pattern: 'stripe' },
  { id: 'stripe-lilac', name: 'Lilac stripes', color: '#c4bcdc', pattern: 'stripe' },
  { id: 'tile-white', name: 'White tiles', color: '#e6e8f0', pattern: 'tile' },
  { id: 'tile-mint', name: 'Mint tiles', color: '#cfe6dd', pattern: 'tile' },
  { id: 'check-sky', name: 'Sky diamonds', color: '#cbdff0', pattern: 'diamond' },
  { id: 'stone', name: 'Stone', color: '#cfd2cf', pattern: 'stone' },
  { id: 'grass', name: 'Grass', color: '#a9d6a0', pattern: 'grass' },
]
export const WALLS: Finish[] = [
  { id: 'slate', name: 'Slate', color: '#6f7f83' },
  { id: 'mist', name: 'Mist', color: '#d6dfe6' },
  { id: 'violet', name: 'Violet', color: '#7d7fb5' },
  { id: 'cream', name: 'Cream', color: '#eadfcb' },
  { id: 'sage', name: 'Sage', color: '#93b39b' },
  { id: 'brick', name: 'Brick', color: '#c07f67' },
  { id: 'teal', name: 'Teal', color: '#4f9197' },
  { id: 'night', name: 'Night', color: '#454d63' },
]
const LAWN = '#d9eed9'

export const floorById = (id: string) => FLOORS.find((f) => f.id === id) ?? FLOORS[0]
export const wallById = (id: string) => WALLS.find((w) => w.id === id) ?? WALLS[0]

function tone(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)))
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`
}

// The same "random" number for the same place every time.
function chance(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

const tiles = new Map<string, HTMLCanvasElement>()

// One floor tile. Patterns repeat every 4 x 2 tiles.
function floorTile(pattern: Pattern, color: string, c: number, r: number) {
  const u = c & 3
  const v = r & 1
  const key = `${pattern}${color}${u}${v}`
  const done = tiles.get(key)
  if (done) return done
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  const X0 = u * 16
  const Y0 = v * 16
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      const x = X0 + i
      const y = Y0 + j
      let f = 1
      if (pattern === 'wood') {
        const plank = y >> 2
        const joint = (plank * 23 + 5) % 64
        f = 1 + (chance(plank, joint) - 0.5) * 0.045
        if ((y & 3) === 3 || (x === joint && (y & 3) !== 3)) f = 0.93
      } else if (pattern === 'carpet') {
        f = (((x >> 1) + (y >> 1)) & 3) === 0 ? 0.955 : (((x >> 1) - (y >> 1)) & 3) === 0 ? 1.03 : 1
      } else if (pattern === 'tile') {
        f = (x & 7) === 7 || (y & 7) === 7 ? 0.94 : (x & 7) === 0 && (y & 7) === 0 ? 1.05 : 1
      } else if (pattern === 'stripe') {
        f = (x & 7) < 4 ? 1 : 0.95
      } else if (pattern === 'diamond') {
        const d = (x & 15) - 8
        const e = (y & 15) - 8
        f = Math.abs(d) + Math.abs(e) < 8 ? 1.03 : 0.95
      } else if (pattern === 'stone') {
        f = chance(x, y) > 0.86 ? 0.92 : chance(y, x) > 0.9 ? 1.06 : 1
      } else {
        f = chance(x, y) > 0.94 ? 0.9 : chance(x + 9, y) > 0.95 ? 1.07 : 1
      }
      ctx.fillStyle = tone(color, f)
      ctx.fillRect(i * 2, j * 2, 2, 2)
    }
  }
  tiles.set(key, canvas)
  return canvas
}

// The first tiles from the top left corner, for drawing a small piece of an office.
interface Extent {
  cols: number
  rows: number
}
const WHOLE: Extent = { cols: OFFICE_W, rows: OFFICE_H }

function drawLawn(ctx: CanvasRenderingContext2D, { cols, rows }: Extent) {
  ctx.fillStyle = LAWN
  ctx.fillRect(0, 0, cols * TILE, rows * TILE)
  ctx.fillStyle = tone(LAWN, 0.93)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (chance(c, r) < 0.88) continue
      const x = c * TILE + Math.floor(chance(r, c) * 10) * 2
      const y = r * TILE + Math.floor(chance(c + 3, r) * 12) * 2
      for (const [dx, h] of [[0, 4], [4, 6], [8, 4]]) ctx.fillRect(x + dx, y + 6 - h, 2, h)
    }
  }
}

const INK = '#39444f'

function drawWallCell(ctx: CanvasRenderingContext2D, grid: Grid, c: number, r: number) {
  const cell = cellAt(grid, c, r)!
  const { color } = wallById(cell.wall)
  const x = c * TILE
  const y = r * TILE
  ctx.fillStyle = tone(color, cell.row === 0 ? 1.02 : 0.97)
  ctx.fillRect(x, y, TILE, TILE)
  if (cell.wall === 'brick') {
    ctx.fillStyle = tone(color, 0.88)
    for (let j = 6; j < TILE; j += 8) {
      ctx.fillRect(x, y + j, TILE, 2)
      ctx.fillRect(x + (((j - 6) / 8) & 1 ? 8 : 24), y + j - 6, 2, 6)
    }
  }
  if (cell.row === 0) {
    ctx.fillStyle = INK
    ctx.fillRect(x, y, TILE, 2)
    ctx.fillStyle = tone(color, 1.25)
    ctx.fillRect(x, y + 2, TILE, 6)
    ctx.fillStyle = tone(color, 0.7)
    ctx.fillRect(x, y + 8, TILE, 2)
  } else {
    ctx.fillStyle = tone(color, 0.8)
    ctx.fillRect(x, y + TILE - 8, TILE, 6)
    ctx.fillStyle = INK
    ctx.fillRect(x, y + TILE - 2, TILE, 2)
  }
  ctx.fillStyle = INK
  if (!cellAt(grid, c - 1, r)?.wall) ctx.fillRect(x, y, 2, TILE)
  if (!cellAt(grid, c + 1, r)?.wall) ctx.fillRect(x + TILE - 2, y, 2, TILE)
}

function drawGround(ctx: CanvasRenderingContext2D, grid: Grid, extent: Extent) {
  const { cols, rows } = extent
  drawLawn(ctx, extent)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cellAt(grid, c, r)!
      if (!cell.floor || cell.wall) continue
      const { pattern, color } = floorById(cell.floor)
      ctx.drawImage(floorTile(pattern, color, c, r), c * TILE, r * TILE)
      const above = cellAt(grid, c, r - 1)
      if (above?.wall) {
        ctx.fillStyle = 'rgba(40, 48, 70, 0.14)'
        ctx.fillRect(c * TILE, r * TILE, TILE, 6)
      }
    }
  }
  for (const [key, style] of grid.edges) {
    const [c, r] = key.split(',').map(Number)
    const x = c * TILE
    const y = r * TILE
    const { color } = wallById(style)
    if (cellAt(grid, c, r)?.floor) {
      ctx.fillStyle = 'rgba(40, 48, 70, 0.1)'
      ctx.fillRect(x + 4, y, 4, TILE)
    }
    ctx.fillStyle = INK
    ctx.fillRect(x - 4, y, 8, TILE)
    ctx.fillStyle = tone(color, 1.25)
    ctx.fillRect(x - 2, y, 4, TILE)
    if (cellAt(grid, c, r)?.wall || cellAt(grid, c - 1, r)?.wall) continue
    // A wooden post where a side wall stops at a doorway.
    for (const [open, py] of [[!grid.edges.has(`${c},${r - 1}`), y], [!grid.edges.has(`${c},${r + 1}`), y + TILE - 8]] as const) {
      if (!open) continue
      ctx.fillStyle = INK
      ctx.fillRect(x - 6, py, 12, 8)
      ctx.fillStyle = '#d99a63'
      ctx.fillRect(x - 4, py + 2, 8, 4)
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) if (cellAt(grid, c, r)!.wall) drawWallCell(ctx, grid, c, r)
  }
}

export function groundCanvas(grid: Grid, extent = WHOLE) {
  const canvas = document.createElement('canvas')
  canvas.width = extent.cols * TILE
  canvas.height = extent.rows * TILE
  drawGround(canvas.getContext('2d')!, grid, extent)
  return canvas
}

export function drawSprite(ctx: CanvasRenderingContext2D, atlas: CanvasImageSource, s: Pick<Sprite, 'frame' | 'x' | 'y'>) {
  const [x, y, w, h] = FRAMES[s.frame]
  ctx.drawImage(atlas, x, y, w, h, s.x, s.y, w, h)
}
