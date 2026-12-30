import Phaser from 'phaser'
import { PlayerBehavior } from '../../../types/PlayerBehavior'
import { PlayerStatus, STATUS_CONFIG } from '../../../types/PlayerStatus'
import { IStatusNote } from '../../../types/IOfficeState'
import { noteLabel } from '../utils/status'

export const sittingShiftData = {
  up: [0, 3, -10],
  down: [0, 3, 1],
  left: [0, -8, 10],
  right: [0, -8, 10],
}

export default class Player extends Phaser.Physics.Arcade.Sprite {
  playerId: string
  playerTexture: string
  playerBehavior = PlayerBehavior.IDLE
  readyToConnect = false
  videoConnected = false
  playerName: Phaser.GameObjects.Text
  playerContainer: Phaser.GameObjects.Container
  private playerDialogBubble: Phaser.GameObjects.Container
  private statusDot: Phaser.GameObjects.Arc
  private jobTitleText: Phaser.GameObjects.Text
  private statusNoteText: Phaser.GameObjects.Text
  private timeoutID?: number

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    id: string,
    frame?: string | number
  ) {
    super(scene, x, y, texture, frame)

    this.playerId = id
    this.playerTexture = texture
    this.setDepth(this.y)

    this.anims.play(`${this.playerTexture}_idle_down`, true)

    this.playerContainer = this.scene.add.container(this.x, this.y - 30).setDepth(5000)

    // Dialog bubble (above name)
    this.playerDialogBubble = this.scene.add.container(0, 0).setDepth(5000)
    this.playerContainer.add(this.playerDialogBubble)

    // Player name
    this.playerName = this.scene.add
      .text(0, 0, '')
      .setFontFamily('Arial')
      .setFontSize(12)
      .setColor('#000000')
      .setOrigin(0.5)
    this.playerContainer.add(this.playerName)

    // Job title (below name, smaller gray text)
    this.jobTitleText = this.scene.add
      .text(0, 14, '')
      .setFontFamily('Arial')
      .setFontSize(9)
      .setColor('#555555')
      .setOrigin(0.5)
    this.playerContainer.add(this.jobTitleText)

    // Status dot (small circle above name)
    this.statusDot = this.scene.add.arc(0, -14, 5, 0, 360, false, 0x2ecc71)
    this.playerContainer.add(this.statusDot)

    // Status note (above the dot), for example "Lunch until 1:30 PM"
    this.statusNoteText = this.scene.add
      .text(0, -29, '')
      .setFontFamily('Arial')
      .setFontSize(10)
      .setColor('#262626')
      .setBackgroundColor('#ffffffdd')
      .setPadding(5, 2)
      .setOrigin(0.5)
      .setVisible(false)
    this.playerContainer.add(this.statusNoteText)

    this.scene.physics.world.enable(this.playerContainer)
    const playContainerBody = this.playerContainer.body as Phaser.Physics.Arcade.Body
    const collisionScale = [0.5, 0.2]
    playContainerBody
      .setSize(this.width * collisionScale[0], this.height * collisionScale[1])
      .setOffset(-8, this.height * (1 - collisionScale[1]) + 6)
  }

  setStatusBadge(status: string) {
    const cfg = STATUS_CONFIG[status as PlayerStatus]
    if (cfg) this.statusDot.setFillStyle(cfg.phaserColor)
  }

  setStatusNote(note: IStatusNote | undefined) {
    const label = noteLabel(note)
    this.statusNoteText.setText(label).setVisible(label !== '')
  }

  setJobTitleText(jobTitle: string) {
    this.jobTitleText.setText(jobTitle)
  }

  updateDialogBubble(content: string) {
    this.clearDialogBubble()

    // Over the status dot, or it would cover a short message.
    this.playerContainer.bringToTop(this.playerDialogBubble)
    const isReaction = /^\p{Extended_Pictographic}\uFE0F?$/u.test(content)

    const dialogBubbleText = content.length <= 70 ? content : content.substring(0, 70).concat('...')

    const innerText = this.scene.add
      .text(0, 0, dialogBubbleText, { wordWrap: { width: 165, useAdvancedWrap: true } })
      .setFontFamily('Arial')
      .setFontSize(isReaction ? 22 : 12)
      .setColor('#000000')
      .setOrigin(0.5)

    const innerTextHeight = innerText.height
    const innerTextWidth = innerText.width

    innerText.setY(-innerTextHeight / 2 - this.playerName.height / 2)
    const dialogBoxWidth = innerTextWidth + 10
    const dialogBoxHeight = innerTextHeight + 3
    const dialogBoxX = innerText.x - innerTextWidth / 2 - 5
    const dialogBoxY = innerText.y - innerTextHeight / 2 - 2

    this.playerDialogBubble.add(
      this.scene.add
        .graphics()
        .fillStyle(0xffffff, 1)
        .fillRoundedRect(dialogBoxX, dialogBoxY, dialogBoxWidth, dialogBoxHeight, 3)
        .lineStyle(1, 0x000000, 1)
        .strokeRoundedRect(dialogBoxX, dialogBoxY, dialogBoxWidth, dialogBoxHeight, 3)
    )
    this.playerDialogBubble.add(innerText)

    this.timeoutID = window.setTimeout(() => {
      this.clearDialogBubble()
    }, 6000)
  }

  private clearDialogBubble() {
    clearTimeout(this.timeoutID)
    this.playerDialogBubble.removeAll(true)
  }
}
