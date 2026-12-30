/// <reference path="./nakama-runtime.d.ts" />

// A team's own office layout ("team space"). The client builds it from the game's
// tilesets and saves it here. Only owners and admins can change it; members can read it.
// The layout is checked here so a bad or oversized save is refused, not loaded.
// Offices made in the Studio are version 2 (studioLayout.ts). Version 1 is the older tile grid.

import { requireMember, requireRole, SYSTEM_USER } from './teams'
import { StudioLayoutData, validateStudioLayout } from './studioLayout'

export const LAYOUT_WIDTH = 40
export const LAYOUT_HEIGHT = 30
export const LAYOUT_COLLECTION = 'team_layouts'

// Tile ids (global ids in the Tiled map) for each tileset the layout may use.
// These match the firstgid and tilecount of each tileset in client/public/assets/map/map.json.
const GROUND_GIDS = { min: 1, max: 2560 } // FloorAndGround: floors and walls
const RANGES: Record<string, { min: number; max: number }> = {
  Chair: { min: 2561, max: 2583 },
  Objects: { min: 2584, max: 3431 }, // Modern office, walkable decoration
  ObjectsOnCollide: { min: 2584, max: 3431 }, // Modern office, solid furniture
  Computer: { min: 4680, max: 4684 },
  Whiteboard: { min: 4685, max: 4687 },
  VendingMachine: { min: 5488, max: 5488 },
}
const CHAIR_DIRECTIONS = ['up', 'down', 'left', 'right']

export interface LayoutItem {
  c: number
  r: number
  layer: string
  gid: number
  dir?: string
}

export interface TeamLayoutData {
  version: 1
  width: number
  height: number
  spawn: { c: number; r: number }
  ground: number[]
  items: LayoutItem[]
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v)
}

// Throws with a short message if the layout is not one the game can load.
export function validateLayout(value: unknown): TeamLayoutData | StudioLayoutData {
  const data = value as TeamLayoutData
  if (!data || typeof data !== 'object') throw new Error('The layout is missing')
  if ((data.version as number) === 2) return validateStudioLayout(value)
  if (data.width !== LAYOUT_WIDTH || data.height !== LAYOUT_HEIGHT) throw new Error('The layout has the wrong size')
  if (!Array.isArray(data.ground) || data.ground.length !== LAYOUT_WIDTH * LAYOUT_HEIGHT) {
    throw new Error('The floor is incomplete')
  }
  for (const g of data.ground) {
    if (!isInt(g) || (g !== 0 && (g < GROUND_GIDS.min || g > GROUND_GIDS.max))) throw new Error('The floor uses an unknown tile')
  }
  const spawn = data.spawn
  if (!spawn || !isInt(spawn.c) || !isInt(spawn.r) || spawn.c < 0 || spawn.r < 0 || spawn.c >= LAYOUT_WIDTH || spawn.r >= LAYOUT_HEIGHT) {
    throw new Error('The spawn point is outside the room')
  }
  if (!Array.isArray(data.items)) throw new Error('The items are missing')
  if (data.items.length > LAYOUT_WIDTH * LAYOUT_HEIGHT) throw new Error('There are too many items')

  const cells = new Set<number>()
  for (const item of data.items) {
    if (!isInt(item.c) || !isInt(item.r) || item.c < 0 || item.r < 0 || item.c >= LAYOUT_WIDTH || item.r >= LAYOUT_HEIGHT) {
      throw new Error('An item is outside the room')
    }
    const cell = item.r * LAYOUT_WIDTH + item.c
    if (cells.has(cell)) throw new Error('Two items share one tile')
    cells.add(cell)
    const range = RANGES[item.layer]
    if (!range) throw new Error('An item uses an unknown layer')
    if (!isInt(item.gid) || item.gid < range.min || item.gid > range.max) throw new Error('An item uses an unknown tile')
    if (item.layer === 'Chair') {
      if (!item.dir || CHAIR_DIRECTIONS.indexOf(item.dir) === -1) throw new Error('A chair has no direction')
    } else if (item.dir !== undefined) {
      throw new Error('Only chairs have a direction')
    }
  }
  return {
    version: 1,
    width: LAYOUT_WIDTH,
    height: LAYOUT_HEIGHT,
    spawn: { c: spawn.c, r: spawn.r },
    ground: data.ground.map((g) => g | 0),
    items: data.items.map((i) => ({ c: i.c, r: i.r, layer: i.layer, gid: i.gid, ...(i.dir ? { dir: i.dir } : {}) })),
  }
}

export function readLayout(nk: nkruntime.Nakama, teamId: string): TeamLayoutData | StudioLayoutData | null {
  const res = nk.storageRead([{ collection: LAYOUT_COLLECTION, key: teamId, userId: SYSTEM_USER }])
  return res && res.length > 0 ? (res[0].value as TeamLayoutData | StudioLayoutData) : null
}

function parse<T>(payload: string | undefined): T {
  if (!payload) throw new Error('Missing payload')
  return JSON.parse(payload) as T
}

export const rpcGetTeamLayout: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId } = parse<{ teamId?: string }>(payload)
  requireMember(nk, teamId ?? '', ctx.userId)
  return JSON.stringify({ layout: readLayout(nk, teamId!) })
}

export const rpcSetTeamLayout: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId, layout } = parse<{ teamId?: string; layout?: unknown }>(payload)
  requireRole(nk, teamId ?? '', ctx.userId, ['owner', 'admin'])
  const clean = validateLayout(layout)
  nk.storageWrite([
    { collection: LAYOUT_COLLECTION, key: teamId!, userId: SYSTEM_USER, value: clean, permissionRead: 0, permissionWrite: 0 },
  ])
  return JSON.stringify({ success: true })
}
