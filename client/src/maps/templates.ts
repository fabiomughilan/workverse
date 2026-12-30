// Map templates a team can choose when it is created. Each template is a Tiled
// map file that uses the same tileset and layer names the game scene reads.
// The server keeps a matching list of ids in server/nakama/src/maps.ts.

export interface MapTemplate {
  id: string
  name: string
  description: string
  // Phaser cache key the map is preloaded under (see Bootstrap).
  tilemapKey: string
  // Served path of the Tiled JSON file. Empty for the team space, which is built from the team's layout.
  file: string
}

export const DEFAULT_MAP_ID = 'office'

export const MAP_TEMPLATES: MapTemplate[] = [
  {
    id: 'office',
    name: 'Office',
    description: 'Desks, chairs, computers, a whiteboard and a vending machine.',
    tilemapKey: 'tilemap',
    file: 'assets/map/map.json',
  },
  {
    id: 'open-floor',
    name: 'Open floor',
    description: 'The same building with the furniture removed.',
    tilemapKey: 'tilemap_open_floor',
    file: 'assets/map/open_floor.json',
  },
  {
    id: 'campus',
    name: 'Campus',
    description: 'Two meeting rooms, a café, a lounge, a library and two team areas with desks.',
    tilemapKey: 'tilemap_campus',
    file: 'assets/map/campus.json',
  },
  {
    id: 'team',
    name: 'Team space',
    description: 'The office your team designs in the team space builder.',
    tilemapKey: 'tilemap_team',
    file: '',
  },
]

// Unknown or missing ids (including teams created before templates existed) use the office.
export function templateById(id?: string | null): MapTemplate {
  return MAP_TEMPLATES.find((t) => t.id === id) ?? MAP_TEMPLATES[0]
}
