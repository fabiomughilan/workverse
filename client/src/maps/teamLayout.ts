// A team's own office ("team space"). The layout is a 40 x 30 grid of tiles from the
// game's tilesets. It is turned into a Tiled map at runtime, with the same layer names and
// tilesets the game already reads, so the game loads it like any other office.
// The server checks the saved layout (server/nakama/src/teamLayout.ts). Keep the
// sizes and the layer names in step with it.

export const TEAM_WIDTH = 40
export const TEAM_HEIGHT = 30
export const TILE = 32

export const ITEM_LAYERS = ['Objects', 'ObjectsOnCollide', 'Chair', 'Computer', 'Whiteboard', 'VendingMachine'] as const
export type ItemLayer = (typeof ITEM_LAYERS)[number]
export type ChairDir = 'up' | 'down' | 'left' | 'right'
export const CHAIR_DIRS: ChairDir[] = ['up', 'down', 'left', 'right']

export interface LayoutItem {
  c: number
  r: number
  layer: ItemLayer
  gid: number
  dir?: ChairDir
}

export interface TeamLayout {
  version: 1
  width: number
  height: number
  spawn: { c: number; r: number }
  // One tile id per cell from FloorAndGround; 0 is outside the building.
  ground: number[]
  items: LayoutItem[]
}

// The parts of a Tiled map (map.json) this file reads.
export interface TiledTileset {
  name: string
  firstgid: number
  tilecount: number
  columns: number
  tilewidth: number
  tileheight: number
  imagewidth: number
  imageheight: number
  tiles?: { id: number; properties?: { name: string; value: unknown }[] }[]
}
export interface TiledLayer {
  name: string
  type: string
  data?: number[]
  objects?: Record<string, unknown>[]
  width?: number
  height?: number
}
export interface TiledMap {
  tilesets: TiledTileset[]
  layers: TiledLayer[]
  [key: string]: unknown
}

// Where each tileset image is served. Matches the paths the game preloads.
const TILESET_PATHS: Record<string, string> = {
  FloorAndGround: 'assets/map/FloorAndGround.png',
  chair: 'assets/items/chair.png',
  Modern_Office_Black_Shadow: 'assets/tileset/Modern_Office_Black_Shadow.png',
  Generic: 'assets/tileset/Generic.png',
  computer: 'assets/items/computer.png',
  whiteboard: 'assets/items/whiteboard.png',
  Basement: 'assets/tileset/Basement.png',
  vendingmachine: 'assets/items/vendingmachine.png',
}

export interface Sprite {
  src: string
  imageW: number
  imageH: number
  x: number
  y: number
  w: number
  h: number
}

// Where a tile sits in its tileset image, and how big it is.
export function spriteFor(base: TiledMap, gid: number): Sprite | null {
  const t = base.tilesets.find((ts) => gid >= ts.firstgid && gid < ts.firstgid + ts.tilecount)
  const src = t && TILESET_PATHS[t.name]
  if (!t || !src) return null
  const index = gid - t.firstgid
  return {
    src,
    imageW: t.imagewidth,
    imageH: t.imageheight,
    x: (index % t.columns) * t.tilewidth,
    y: Math.floor(index / t.columns) * t.tileheight,
    w: t.tilewidth,
    h: t.tileheight,
  }
}

// CSS that paints one sprite at a given scale (1 = the tile's own pixel size).
export function spriteStyle(s: Sprite, scale: number): Record<string, string> {
  return {
    backgroundImage: `url(${s.src})`,
    backgroundPosition: `${-s.x * scale}px ${-s.y * scale}px`,
    backgroundSize: `${s.imageW * scale}px ${s.imageH * scale}px`,
    backgroundRepeat: 'no-repeat',
    width: `${s.w * scale}px`,
    height: `${s.h * scale}px`,
  }
}

export type PaletteKind = 'floor' | 'wall' | 'item'

export interface PaletteEntry {
  key: string
  kind: PaletteKind
  layer?: ItemLayer
  gid: number
  label: string
  sprite: Sprite
  // How often the office uses this tile, so the starter room picks the common floor and wall.
  uses: number
}

// Every tile the builder may use, taken from the game's own office map.
export function buildPalette(base: TiledMap): PaletteEntry[] {
  const out: PaletteEntry[] = []
  const ground = base.layers.find((l) => l.name === 'Ground')
  const groundTiles = base.tilesets.find((t) => t.name === 'FloorAndGround')
  const collides = (gid: number) => {
    const t = groundTiles?.tiles?.find((x) => x.id === gid - (groundTiles?.firstgid ?? 1))
    return !!t?.properties?.some((p) => p.name === 'collides' && p.value === true)
  }

  const groundGids = [...new Set((ground?.data ?? []).filter((g) => g !== 0))].sort((a, b) => a - b)
  groundGids.forEach((gid) => {
    const sprite = spriteFor(base, gid)
    if (!sprite) return
    const wall = collides(gid)
    const uses = (ground?.data ?? []).filter((g) => g === gid).length
    out.push({ key: `ground:${gid}`, kind: wall ? 'wall' : 'floor', gid, label: wall ? 'Wall' : 'Floor', sprite, uses })
  })

  for (const layer of ITEM_LAYERS) {
    const l = base.layers.find((x) => x.name === layer)
    const gids = [...new Set((l?.objects ?? []).map((o) => o.gid as number))].sort((a, b) => a - b)
    gids.forEach((gid) => {
      const sprite = spriteFor(base, gid)
      if (!sprite) return
      const uses = (l?.objects ?? []).filter((o) => o.gid === gid).length
      out.push({ key: `${layer}:${gid}`, kind: 'item', layer, gid, label: LAYER_LABEL[layer], sprite, uses })
    })
  }
  return out
}

const LAYER_LABEL: Record<ItemLayer, string> = {
  Objects: 'Decor',
  ObjectsOnCollide: 'Furniture',
  Chair: 'Chair',
  Computer: 'Computer',
  Whiteboard: 'Whiteboard',
  VendingMachine: 'Vending machine',
}

// A room with walls and floor, so a new team starts with something to edit.
export function starterLayout(palette: PaletteEntry[]): TeamLayout {
  const mostUsed = (kind: PaletteKind) =>
    palette.filter((p) => p.kind === kind).sort((a, b) => b.uses - a.uses)[0]?.gid ?? 0
  const floor = mostUsed('floor')
  const wall = mostUsed('wall') || floor
  const ground = new Array<number>(TEAM_WIDTH * TEAM_HEIGHT).fill(0)
  const left = 2
  const top = 2
  const right = 13
  const bottom = 9
  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      const edge = c === left || c === right || r === top || r === bottom
      ground[r * TEAM_WIDTH + c] = edge ? wall : floor
    }
  }
  return { version: 1, width: TEAM_WIDTH, height: TEAM_HEIGHT, spawn: { c: 7, r: 6 }, ground, items: [] }
}

// The game's office map with this layout put in its place. Layers the builder does not
// use are emptied, so the game still finds every layer it reads.
export function buildTiledMap(base: TiledMap, layout: TeamLayout): TiledMap {
  const map = JSON.parse(JSON.stringify(base)) as TiledMap
  let nextId = 1
  for (const layer of map.layers) {
    if (layer.name === 'Ground') {
      layer.data = layout.ground.slice()
      layer.width = TEAM_WIDTH
      layer.height = TEAM_HEIGHT
      continue
    }
    if (layer.type !== 'objectgroup') continue
    const objects: Record<string, unknown>[] = []
    for (const item of layout.items) {
      if (item.layer !== layer.name) continue
      const sprite = spriteFor(map, item.gid)
      if (!sprite) continue
      const obj: Record<string, unknown> = {
        id: nextId++,
        gid: item.gid,
        name: '',
        type: '',
        rotation: 0,
        visible: true,
        // Tiled places tile objects by their bottom-left corner, so the bottom is the cell's bottom edge.
        x: item.c * TILE,
        y: (item.r + 1) * TILE,
        width: sprite.w,
        height: sprite.h,
      }
      if (item.layer === 'Chair') {
        obj.properties = [{ name: 'direction', type: 'string', value: item.dir ?? 'down' }]
      }
      objects.push(obj)
    }
    layer.objects = objects
  }
  return map
}

// Where a player appears in a team space, in game pixels.
export function spawnPixels(layout: TeamLayout) {
  return { x: layout.spawn.c * TILE + TILE / 2, y: layout.spawn.r * TILE + TILE / 2 }
}
