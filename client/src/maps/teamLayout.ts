// Team offices saved before the Studio (src/studio) existed: a 40 x 30 grid of tiles from the
// game's tilesets. They are turned into a Tiled map at runtime, with the same layer names and
// tilesets the game already reads, so the game loads them like any other office. Nothing makes
// these any more, but a team keeps its old office until it saves a new one.

const TEAM_WIDTH = 40
const TEAM_HEIGHT = 30
const TILE = 32

type ItemLayer = 'Objects' | 'ObjectsOnCollide' | 'Chair' | 'Computer' | 'Whiteboard' | 'VendingMachine'
export type ChairDir = 'up' | 'down' | 'left' | 'right'

interface LayoutItem {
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
interface TiledTileset {
  name: string
  firstgid: number
  tilecount: number
  tilewidth: number
  tileheight: number
}
interface TiledLayer {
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

// The game's office map with this layout put in its place. Layers it does not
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
      const tileset = map.tilesets.find((t) => item.gid >= t.firstgid && item.gid < t.firstgid + t.tilecount)
      if (!tileset) continue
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
        width: tileset.tilewidth,
        height: tileset.tileheight,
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
