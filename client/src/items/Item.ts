import Phaser from 'phaser'
import { ItemType } from '../../../types/Items'
import { keepScreenSize } from '../utils/zoom'

export default class Item extends Phaser.Physics.Arcade.Sprite {
  private statusBox!: Phaser.GameObjects.Container
  itemType!: ItemType

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame?: string | number) {
    super(scene, x, y, texture, frame)

    // on top of everything, we can add text in it later
    this.statusBox = this.scene.add.container().setDepth(10000)
    keepScreenSize(this.statusBox)
  }

  // add text into status box container
  setStatusBox(text: string) {
    const innerText = this.scene.add
      .text(0, 0, text)
      .setFontFamily('Arial')
      .setFontSize(14)
      .setColor('#000000')

    // set statusBox slightly larger than the text in it
    const statusBoxWidth = innerText.width + 4
    const statusBoxHeight = innerText.height + 2
    const statusBoxX = -statusBoxWidth * 0.5
    const statusBoxY = 0
    this.statusBox.setPosition(this.x, this.y - this.height * 0.25)
    this.statusBox.add(
      this.scene.add
        .graphics()
        .fillStyle(0xffffff, 1)
        .fillRoundedRect(statusBoxX, statusBoxY, statusBoxWidth, statusBoxHeight, 3)
        .lineStyle(1.5, 0x000000, 1)
        .strokeRoundedRect(statusBoxX, statusBoxY, statusBoxWidth, statusBoxHeight, 3)
    )
    this.statusBox.add(innerText.setPosition(statusBoxX + 2, statusBoxY))
  }

  // remove everything in the status box container
  clearStatusBox() {
    this.statusBox.removeAll(true)
  }
}
