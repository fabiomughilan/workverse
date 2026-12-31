import Phaser from 'phaser'
import type Chair from '../items/Chair'
import type { DeskOwners } from '../stores/DeskStore'
import { Point, Rect } from '../utils/pathfinding'
import { keepScreenSize } from '../utils/zoom'

// From the middle of a seat to the table in front of it.
const REACH = 40
const AHEAD = { up: [0, -REACH], down: [0, REACH], left: [-REACH, 0], right: [REACH, 0] }
// Desks can stand 96 pixels apart, so a plate has room for a first name.
const NAME_MAX = 12
// Further out the plates would touch.
const SMALLEST_ZOOM = 0.75
// Someone this close to the middle of a chair is sitting on it.
const SEATED_RANGE = 14

// A seat is a desk when it faces a computer or a desk.
export function facesDesk(chair: Chair, desks: Rect[]) {
  const [dx, dy] = AHEAD[chair.itemDirection as keyof typeof AHEAD] ?? [0, 0]
  const seat = chair.seatBox()
  const x = seat.x + seat.w / 2 + dx
  const y = seat.y + seat.h / 2 + dy
  return desks.some((d) => x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h)
}

export function isSeated(at: Point, chair: Chair) {
  return Math.abs(at.x - chair.x) < SEATED_RANGE && Math.abs(at.y - chair.y) < SEATED_RANGE
}

function shortName(name: string) {
  const [first] = name.trim().split(/\s+/)
  return first.length > NAME_MAX ? `${first.slice(0, NAME_MAX - 1)}…` : first
}

// Small signs with the owner's name at desks that are claimed. A sign goes away while someone sits
// there, as their own name is in the same place.
export default class DeskPlates {
  private plates: { chair: Chair; plate: Phaser.GameObjects.Text }[] = []
  private shown?: DeskOwners | null

  constructor(private scene: Phaser.Scene, private chairs: Chair[]) {}

  update(owners: DeskOwners | null, myDesk: string | null, people: Point[]) {
    if (owners !== this.shown) {
      this.shown = owners
      this.plates.forEach(({ plate }) => plate.destroy())
      this.plates = this.chairs
        .filter((chair) => owners?.[chair.deskId!])
        .map((chair) => ({ chair, plate: this.addPlate(chair, owners![chair.deskId!].name, chair.deskId === myDesk) }))
    }
    const near = this.scene.cameras.main.zoom >= SMALLEST_ZOOM
    for (const { chair, plate } of this.plates) plate.setVisible(near && !people.some((p) => isSeated(p, chair)))
  }

  private addPlate(chair: Chair, name: string, mine: boolean) {
    // Behind a chair that faces down is the wall or the aisle, and below one that faces up is the floor.
    const above = chair.itemDirection === 'down'
    const plate = this.scene.add
      .text(chair.x, above ? chair.y - 12 : chair.y + 30, mine ? 'You' : shortName(name))
      .setFontFamily("'Geist Variable', Arial, sans-serif")
      .setFontSize(12)
      .setFontStyle('600')
      .setColor('#262626')
      .setBackgroundColor(mine ? '#ffe27a' : '#fafafaeb')
      .setPadding(6, 2)
      .setOrigin(0.5, above ? 1 : 0)
      .setDepth(4500)
    keepScreenSize(plate)
    return plate
  }
}
