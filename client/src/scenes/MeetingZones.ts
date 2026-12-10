export interface MeetingZone {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
  color: number
}

// Zones are in Phaser world-space (pixels). Adjust if the map layout differs.
export const MEETING_ZONES: MeetingZone[] = [
  { id: 'zone-a', label: 'Meeting Room A', x: 100, y: 120, w: 240, h: 180, color: 0x3498db },
  { id: 'zone-b', label: 'Meeting Room B', x: 1060, y: 120, w: 240, h: 180, color: 0x9b59b6 },
  { id: 'break',  label: 'Break Room',     x: 580, y: 820, w: 260, h: 160, color: 0x27ae60 },
]

export function createZoneOverlays(scene: Phaser.Scene) {
  const graphics = scene.add.graphics()

  for (const zone of MEETING_ZONES) {
    // Semi-transparent fill
    graphics.fillStyle(zone.color, 0.08)
    graphics.fillRect(zone.x, zone.y, zone.w, zone.h)

    // Dashed border
    graphics.lineStyle(2, zone.color, 0.5)
    graphics.strokeRect(zone.x, zone.y, zone.w, zone.h)

    // Label text
    scene.add
      .text(zone.x + zone.w / 2, zone.y + 12, zone.label, {
        fontFamily: 'Arial',
        fontSize: '11px',
        color: `#${zone.color.toString(16).padStart(6, '0')}`,
        backgroundColor: '#00000066',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.85)
      .setDepth(9999)
  }
}

export function getZoneAt(x: number, y: number): MeetingZone | null {
  for (const zone of MEETING_ZONES) {
    if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) {
      return zone
    }
  }
  return null
}
