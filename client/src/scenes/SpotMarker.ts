import Phaser from 'phaser'
import { Point } from '../utils/pathfinding'

const SIZE = 32

// The square on the floor that shows where a click walks to.
export function addSpotMarker(scene: Phaser.Scene) {
  const square = scene.add.graphics().setDepth(4000).setVisible(false)
  const draw = (width: number, colour: number, alpha: number) =>
    square.lineStyle(width, colour, alpha).strokeRoundedRect(-SIZE / 2 + 2, -SIZE / 2 + 2, SIZE - 4, SIZE - 4, 5)
  square.fillStyle(0xffffff, 0.18).fillRoundedRect(-SIZE / 2 + 2, -SIZE / 2 + 2, SIZE - 4, SIZE - 4, 5)
  draw(4, 0x1c1c1e, 0.45)
  draw(2, 0xffffff, 1)
  return (at: Point | null) => {
    square.setVisible(!!at)
    if (at) square.setPosition(at.x, at.y)
  }
}
