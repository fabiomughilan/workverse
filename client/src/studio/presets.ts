import type { ChairDir } from '../maps/teamLayout'
import { OFFICE_H, OFFICE_W, STEP, StudioDoor, StudioLayout, StudioObject, StudioRoom, TILE, nextId } from './layout'

// Ready-made pieces of an office. Everything is measured from the piece's own top left corner:
// rooms and doors in tiles, objects in pixels.

type Obj = [k: string, x: number, y: number, s?: string, d?: ChairDir]
type Room = Omit<StudioRoom, 'id'>
type Door = Omit<StudioDoor, 'id'>

export interface Preset {
  id: string
  name: string
  // Its size in tiles.
  w: number
  h: number
  rooms: Room[]
  doors: Door[]
  objects: Obj[]
}

// A desk with screens and a chair, seen from behind. 112 pixels wide.
const workplace = (x: number, y: number, chair = 'grey', desk = 'white', screens = '4'): Obj[] => [
  ['desk', x, y, desk],
  ['computer', x + 8, y - 16, screens],
  ['chair', x + 40, y + 24, chair, 'up'],
]

const room = (name: string, w: number, h: number, floor: string, wall: string, meeting = false): Room => ({
  kind: 'room', name, meeting, x: 0, y: 0, w, h, floor, wall,
})
const area = (name: string, w: number, h: number, floor: string): Room => ({ kind: 'area', name, x: 0, y: 0, w, h, floor, wall: 'slate' })
// A doorway two tiles wide in the wall at the bottom of a room.
const exit = (x: number, h: number): Door => ({ side: 'h', x, y: h - 2, len: 2 })

export const PRESETS: Preset[] = [
  {
    id: 'public-room', name: 'Public Room', w: 10, h: 9,
    rooms: [room('', 10, 9, 'wood-sand', 'slate')],
    doors: [exit(4, 9)],
    objects: [['window-wide', 32, 16], ['window-wide', 200, 16], ['window', 40, 240], ['window', 224, 240]],
  },
  {
    id: 'meeting-room', name: 'Meeting Room', w: 12, h: 11,
    rooms: [room('Meeting room', 12, 11, 'carpet-blue', 'violet', true)],
    doors: [exit(5, 11)],
    objects: [
      ['window', 40, 16], ['whiteboard', 160, 0, '1'], ['window', 288, 16],
      ['chair', 120, 88, 'red', 'down'], ['chair', 176, 88, 'red', 'down'], ['chair', 232, 88, 'red', 'down'],
      ['meeting-table', 104, 136, 'white'], ['meeting-table', 192, 136, 'white'], ['laptop', 176, 144],
      ['chair', 64, 128, 'red', 'right'], ['chair', 288, 128, 'red', 'left'],
      ['chair', 120, 192, 'red', 'up'], ['chair', 176, 192, 'red', 'up'], ['chair', 232, 192, 'red', 'up'],
      ['plant-bushy', 8, 48], ['plant-bushy', 344, 48], ['window-wide', 32, 304], ['window-wide', 264, 304],
    ],
  },
  {
    id: 'private-desk', name: 'Private Desk', w: 5, h: 4,
    rooms: [area('', 5, 4, 'carpet-grey')],
    doors: [],
    objects: [...workplace(24, 32, 'blue'), ['ficus-small', 0, 8]],
  },
  {
    id: 'team-area', name: 'Team Area', w: 12, h: 9,
    rooms: [area('Team area', 12, 9, 'stripe-slate')],
    doors: [],
    objects: [
      ...workplace(80, 40), ...workplace(192, 40, 'grey', 'white', '1'), ...workplace(80, 168, 'grey', 'white', '0'), ...workplace(192, 168),
      ['ficus', 24, 24], ['ficus', 320, 24], ['bookshelf', 16, 176, 'oak'], ['ficus-tall', 328, 184],
    ],
  },
  {
    id: 'coworking', name: 'Coworking Area', w: 10, h: 8,
    rooms: [area('Coworking area', 10, 8, 'wood-peach')],
    doors: [],
    objects: [
      ['chair', 96, 32, 'teal', 'down'], ['chair', 176, 32, 'orange', 'down'],
      ['plank-table', 80, 80, 'oak'], ['plank-table', 152, 80, 'oak'], ['laptop', 104, 80], ['laptop', 184, 88], ['vase', 144, 80, 'pink'],
      ['chair', 96, 128, 'orange', 'up'], ['chair', 176, 128, 'teal', 'up'],
      ['bean-bag', 24, 72, 'sky'], ['bean-bag', 264, 72, 'red'], ['topiary', 16, 176], ['topiary', 272, 176],
    ],
  },
  {
    id: 'open-desk', name: 'Open Desk', w: 4, h: 4,
    rooms: [],
    doors: [],
    objects: workplace(8, 32),
  },
  {
    id: 'lounge', name: 'Lounge', w: 9, h: 7,
    rooms: [area('Lounge', 9, 7, 'carpet-rose')],
    doors: [],
    objects: [
      ['rug-large', 88, 72, 'red'], ['sofa', 96, 8, 'slate', 'down'], ['lounge-table', 104, 96], ['sofa', 96, 152, 'slate', 'up'],
      ['bean-bag', 32, 72, 'green'], ['bean-bag', 224, 72, 'green'], ['ficus', 24, 0], ['ficus', 224, 0],
    ],
  },
  {
    id: 'kitchen', name: 'Kitchen', w: 12, h: 11,
    rooms: [room('Kitchen', 12, 11, 'tile-mint', 'sage')],
    doors: [exit(5, 11)],
    objects: [
      ['sideboard', 16, 24, 'oak'], ['sink', 112, 40], ['mini-fridge', 184, 48], ['coffee-machine', 232, 24], ['snack-machine', 288, 24], ['water', 344, 32],
      ['round-table', 88, 168, 'oak'], ['stool', 48, 160, 'yellow', 'right'], ['stool', 144, 160, 'red', 'left'],
      ['round-table', 248, 168, 'oak'], ['stool', 208, 160, 'blue', 'right'], ['stool', 304, 160, 'yellow', 'left'],
      ['window-wide', 32, 304, 'white'], ['window-wide', 264, 304, 'white'],
    ],
  },
  {
    id: 'library', name: 'Library', w: 12, h: 11,
    rooms: [room('Library', 12, 11, 'wood-oak', 'cream')],
    doors: [exit(5, 11)],
    objects: [
      ['bookcase-wide', 8, 0, 'oak'], ['bookcase', 144, 0, 'oak'], ['bookcase-wide', 256, 0, 'oak'],
      ['rug-square', 136, 136], ['bean-bag', 104, 144, 'red'], ['bean-bag', 248, 144, 'sky'], ['lounge-table', 152, 168], ['books', 160, 160],
      ['globe', 24, 208, 'gold'], ['lectern', 328, 200], ['window-wide', 32, 304, 'wood'], ['window-wide', 264, 304, 'wood'],
    ],
  },
  {
    id: 'garden', name: 'Garden', w: 11, h: 8,
    rooms: [],
    doors: [],
    objects: [
      ['tree-birch', 0, 0], ['tree-blossom', 248, 16], ['pond', 128, 96], ['bench', 144, 32, 'light'], ['bush', 0, 160, 'rose'], ['bush', 280, 168, 'green'],
      ['flower-bed', 104, 208, 'warm'], ['flower-bed', 184, 208, 'cool'], ['lamp-post', 104, 32], ['rock', 72, 152],
    ],
  },
]

export const presetById = (id: string) => PRESETS.find((p) => p.id === id)

// Puts a piece in the office with its top left corner on a tile. Returns the new office and the
// id to select: the room, or the first object of a piece without one.
export function addPreset(layout: StudioLayout, preset: Preset, c: number, r: number) {
  let id = nextId(layout)
  const first = id
  const rooms = preset.rooms.map((x) => ({ ...x, id: id++, x: x.x + c, y: x.y + r }))
  const doors = preset.doors.map((x) => ({ ...x, id: id++, x: x.x + c, y: x.y + r }))
  const objects = preset.objects.map(([k, x, y, s, d]): StudioObject => ({
    id: id++, k, x: Math.round(x / STEP) + (c * TILE) / STEP, y: Math.round(y / STEP) + (r * TILE) / STEP, ...(s ? { s } : {}), ...(d ? { d } : {}),
  }))
  return {
    layout: { ...layout, rooms: [...layout.rooms, ...rooms], doors: [...layout.doors, ...doors], objects: [...layout.objects, ...objects] },
    id: first,
  }
}

export const emptyLayout = (): StudioLayout => ({
  version: 2, width: OFFICE_W, height: OFFICE_H, spawn: { c: 32, r: 24 }, rooms: [], doors: [], objects: [],
})

// The office a team starts from: three rooms over a hall with two teams and a lounge, and a garden.
export function starterLayout(): StudioLayout {
  let at: StudioLayout = { ...emptyLayout(), spawn: { c: 31, r: 30 } }
  const put = (id: string, c: number, r: number) => {
    at = addPreset(at, presetById(id)!, c, r).layout
  }
  const add = (part: Partial<Preset>) => {
    at = addPreset(at, { id: '', name: '', w: 0, h: 0, rooms: [], doors: [], objects: [], ...part }, 0, 0).layout
  }
  add({ rooms: [{ kind: 'room', name: 'Office hall', x: 12, y: 15, w: 40, h: 19, floor: 'wood-sand', wall: 'slate' }] })
  put('meeting-room', 12, 6)
  put('library', 24, 6)
  put('kitchen', 40, 6)
  put('team-area', 14, 20)
  put('team-area', 38, 20)
  put('lounge', 27, 20)
  const px = (tiles: number) => tiles * TILE
  add({
    rooms: [
      { kind: 'area', name: '', x: 30, y: 34, w: 4, h: 8, floor: 'stone', wall: 'slate' },
      { kind: 'area', name: '', x: 14, y: 42, w: 36, h: 3, floor: 'stone', wall: 'slate' },
    ],
    doors: [{ side: 'h', x: 31, y: 32, len: 2 }],
    objects: [
      ['whiteboard', px(37), px(15), '2'],
      ['window-wide', px(13), px(32) + 16], ['window-wide', px(17), px(32) + 16], ['window-wide', px(21), px(32) + 16], ['window-wide', px(25), px(32) + 16],
      ['window-wide', px(36), px(32) + 16], ['window-wide', px(40), px(32) + 16], ['window-wide', px(44), px(32) + 16], ['window-wide', px(48), px(32) + 16],
      ['mat', px(31) + 8, px(31), 'green'],
      ['tree-birch', px(8), px(2)], ['tree-oak', px(17), px(1)], ['pine', px(22), px(2)], ['tree-maple', px(28), px(1)], ['tree-birch', px(36), px(1)],
      ['tree-blossom', px(37), px(8)], ['bush', px(37), px(13), 'rose'], ['tree-oak', px(43), px(1)], ['pine', px(48), px(2)], ['tree-maple', px(53), px(3)],
      ['tree-maple', px(3), px(6)], ['pine', px(8), px(10)], ['tree-oak', px(5), px(15)], ['bush', px(9), px(20), 'lime'], ['tree-birch', px(3), px(23)], ['pine-small', px(9), px(27)],
      ['tree-oak', px(54), px(9)], ['bush', px(53), px(15), 'green'], ['tree-autumn', px(57), px(16)], ['pine', px(54), px(22)], ['tree-birch', px(58), px(26)], ['bush', px(53), px(29), 'white'],
      ['bush', px(27), px(34) + 16, 'green'], ['bush', px(35), px(34) + 16, 'green'], ['lamp-post', px(29), px(37)], ['lamp-post', px(34) + 8, px(37)],
      ['tree-oak', px(6), px(41)], ['tree-maple', px(20), px(35)], ['tree-birch', px(13), px(35)], ['tree-oak', px(53), px(42)], ['pine', px(58), px(38)], ['pine', px(2), px(36)],
      ['flower-bed', px(18), px(40), 'warm'], ['flower-bed', px(22), px(40), 'cool'],
    ],
  })
  put('garden', 40, 34)
  return at
}
