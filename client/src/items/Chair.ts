import { ItemType } from '../../../types/Items'
import Item from './Item'
import { Rect } from '../utils/pathfinding'

export default class Chair extends Item {
  itemDirection?: string
  // Set when the seat is at a desk someone can claim. It stays the same as long as the desk is there.
  deskId?: string

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame?: string | number) {
    super(scene, x, y, texture, frame)

    this.itemType = ItemType.CHAIR
  }

  // The part of the 32x64 picture that stands on the floor. Seats seen from the side are narrower.
  seatBox(): Rect {
    const w = this.itemDirection === 'left' || this.itemDirection === 'right' ? 24 : 32
    return { x: this.x - w / 2, y: this.y + 2, w, h: 26 }
  }

  onOverlapDialog() {
    this.setDialogBox('Press E to sit')
  }
}
