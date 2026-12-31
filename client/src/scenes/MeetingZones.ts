import type { Place } from '../studio/layout'
import { keepScreenSize } from '../utils/zoom'

export interface MeetingZone {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
  color: number
}

// Office building, also used by Open floor (map is 1280x960, 32px tiles)
// Upper-left rooms: rows 4-7, cols 5-18  → x=160-607, y=128-256
// Upper-right rooms: rows 1-7, cols 19-33 → x=608-1056, y=32-256
// Lower-right area: rows 25-29, cols 19-39 → x=608-1248, y=800-928
const OFFICE_ZONES: MeetingZone[] = [
  { id: 'zone-a', label: 'Meeting Room A', x: 180, y: 135, w: 380, h: 110, color: 0x3498db },
  { id: 'zone-b', label: 'Meeting Room B', x: 630, y: 42,  w: 380, h: 210, color: 0x9b59b6 },
  { id: 'break',  label: 'Break Room',     x: 645, y: 818, w: 560, h: 100, color: 0x27ae60 },
]

// Campus: each zone is the floor of one meeting room, wall to wall.
const CAMPUS_ZONES: MeetingZone[] = [
  { id: 'zone-a', label: 'Meeting Room A', x: 32, y: 64, w: 416, h: 224, color: 0x3498db },
  { id: 'zone-b', label: 'Meeting Room B', x: 480, y: 64, w: 416, h: 224, color: 0x9b59b6 },
]

const ZONES_BY_MAP: Record<string, MeetingZone[]> = {
  office: OFFICE_ZONES,
  'open-floor': OFFICE_ZONES,
  campus: CAMPUS_ZONES,
}

// The named rooms of the team space that is loaded. They are wherever the team put them.
let teamPlaces: Place[] = []

export function setTeamPlaces(places: Place[]) {
  teamPlaces = places
}

export function zonesForMap(mapId: string): MeetingZone[] {
  if (mapId === 'team') return teamPlaces.filter((p) => p.meeting).map((p) => ({ ...p, color: 0x3498db }))
  return ZONES_BY_MAP[mapId] ?? []
}

interface Area {
  label: string
  x: number
  y: number
  w: number
  h: number
}

// Places with a name but no meeting zone. Used to say where someone is.
const CAMPUS_AREAS: Area[] = [
  { label: 'Café', x: 928, y: 64, w: 576, h: 256 },
  { label: 'Lounge', x: 128, y: 416, w: 448, h: 256 },
  { label: 'Library', x: 32, y: 736, w: 480, h: 320 },
  { label: 'Team area 1', x: 768, y: 448, w: 736, h: 224 },
  { label: 'Team area 2', x: 768, y: 768, w: 736, h: 224 },
]

export function placeName(mapId: string, x: number, y: number): string {
  const areas: Area[] = mapId === 'team' ? teamPlaces : [...zonesForMap(mapId), ...(mapId === 'campus' ? CAMPUS_AREAS : [])]
  const area = areas.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h)
  return area?.label ?? 'In the office'
}

export function createZoneOverlays(scene: Phaser.Scene, zones: MeetingZone[]) {
  const graphics = scene.add.graphics()

  for (const zone of zones) {
    // Semi-transparent fill
    graphics.fillStyle(zone.color, 0.08)
    graphics.fillRect(zone.x, zone.y, zone.w, zone.h)

    // Dashed border
    graphics.lineStyle(2, zone.color, 0.5)
    graphics.strokeRect(zone.x, zone.y, zone.w, zone.h)

    // Label text
    const label = scene.add
      .text(zone.x + zone.w / 2, zone.y + 12, zone.label, {
        fontFamily: 'Arial',
        fontSize: '13px',
        color: '#fafafa',
        backgroundColor: '#1c1c1eb3',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0)
      .setDepth(9999)
    keepScreenSize(label)
  }
}

export function getZoneAt(zones: MeetingZone[], x: number, y: number): MeetingZone | null {
  for (const zone of zones) {
    if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) {
      return zone
    }
  }
  return null
}
