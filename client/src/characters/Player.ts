import Phaser from 'phaser'
import { PlayerBehavior } from '../../../types/PlayerBehavior'
import { PlayerStatus, STATUS_CONFIG } from '../../../types/PlayerStatus'
import { IStatusNote } from '../../../types/IOfficeState'
import { plainText } from '../utils/formatting'
import { noteLabel } from '../utils/status'
import { keepScreenSize } from '../utils/zoom'

const LABEL_FONT = "'Geist Variable', Arial, sans-serif"
// Where the stack over the head starts, counted from the name's container.
const OVERHEAD_Y = 8
const TAG_PAD_X = 8
const TAG_PAD_Y = 3
const DOT = 8
const DOT_GAP = 6
const STACK_GAP = 4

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
  // Everything over the head. It keeps its size on screen while the office zooms.
  private overhead: Phaser.GameObjects.Container
  private tag: Phaser.GameObjects.Graphics
  private playerDialogBubble: Phaser.GameObjects.Container
  private statusDot: Phaser.GameObjects.Arc
  private jobTitleText: Phaser.GameObjects.Text
  private statusNoteText: Phaser.GameObjects.Text
  private timeoutID?: number
  // Where the name and note end, in pixels on screen from the start of the stack.
  private stackTop = 0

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

    this.overhead = this.scene.add.container(0, OVERHEAD_Y)
    this.playerContainer.add(this.overhead)
    keepScreenSize(this.overhead)

    this.tag = this.scene.add.graphics()
    this.statusDot = this.scene.add.arc(0, 0, DOT / 2, 0, 360, false, 0x2ecc71)
    this.playerName = this.addLabel(14, '#fafafa', '600').setOrigin(0, 0.5)
    this.jobTitleText = this.addLabel(12, '#c4c4c8').setOrigin(0.5, 0)
    // For example "Lunch until 1:30 PM"
    this.statusNoteText = this.addLabel(13, '#262626').setBackgroundColor('#ffffffee').setPadding(7, 3).setOrigin(0.5, 1)
    this.playerDialogBubble = this.scene.add.container(0, 0)
    this.overhead.add([this.tag, this.statusDot, this.playerName, this.jobTitleText, this.statusNoteText, this.playerDialogBubble])
    this.arrangeOverhead()

    this.scene.physics.world.enable(this.playerContainer)
    const playContainerBody = this.playerContainer.body as Phaser.Physics.Arcade.Body
    const collisionScale = [0.5, 0.2]
    playContainerBody
      .setSize(this.width * collisionScale[0], this.height * collisionScale[1])
      .setOffset(-8, this.height * (1 - collisionScale[1]) + 6)
  }

  private addLabel(size: number, colour: string, weight = '') {
    return this.scene.add.text(0, 0, '').setFontFamily(LABEL_FONT).setFontSize(size).setFontStyle(weight).setColor(colour)
  }

  // Stacked from the head up: the tag with the dot, name and job title, then the note, then what they say.
  private arrangeOverhead() {
    const { playerName, jobTitleText, statusNoteText } = this
    const named = playerName.text !== ''
    const titled = named && jobTitleText.text !== ''
    const row = DOT + DOT_GAP + playerName.width
    const width = Math.max(row, titled ? jobTitleText.width : 0) + TAG_PAD_X * 2
    const height = playerName.height + (titled ? jobTitleText.height : 0) + TAG_PAD_Y * 2
    const nameY = -height + TAG_PAD_Y + playerName.height / 2

    this.tag.clear()
    if (named) this.tag.fillStyle(0x1c1c1e, 0.92).fillRoundedRect(-width / 2, -height, width, height, 7)
    this.statusDot.setPosition(-row / 2 + DOT / 2, nameY).setVisible(named)
    playerName.setPosition(-row / 2 + DOT + DOT_GAP, nameY)
    jobTitleText.setPosition(0, nameY + playerName.height / 2).setVisible(titled)

    const noted = statusNoteText.text !== ''
    const overTag = named ? -height - STACK_GAP : 0
    statusNoteText.setPosition(0, overTag).setVisible(noted)
    this.stackTop = overTag - (noted ? statusNoteText.height + STACK_GAP : 0)
    this.playerDialogBubble.setY(this.stackTop)
  }

  // The first free height over the name and note, in the office.
  overheadTop() {
    return this.playerContainer.y + OVERHEAD_Y + this.stackTop * this.overhead.scaleY
  }

  setNameText(name: string) {
    this.playerName.setText(name)
    this.arrangeOverhead()
  }

  setStatusBadge(status: string) {
    const cfg = STATUS_CONFIG[status as PlayerStatus]
    if (cfg) this.statusDot.setFillStyle(cfg.phaserColor)
  }

  setStatusNote(note: IStatusNote | undefined) {
    this.statusNoteText.setText(noteLabel(note))
    this.arrangeOverhead()
  }

  setJobTitleText(jobTitle: string) {
    this.jobTitleText.setText(jobTitle)
    this.arrangeOverhead()
  }

  updateDialogBubble(message: string) {
    this.clearDialogBubble()
    const content = plainText(message)

    const isReaction = /^\p{Extended_Pictographic}\uFE0F?$/u.test(content)

    const dialogBubbleText = content.length <= 70 ? content : content.substring(0, 70).concat('...')

    const innerText = this.scene.add
      .text(0, 0, dialogBubbleText, { wordWrap: { width: 220, useAdvancedWrap: true } })
      .setFontFamily(LABEL_FONT)
      .setFontSize(isReaction ? 30 : 14)
      .setColor('#000000')
      .setOrigin(0.5)

    const innerTextHeight = innerText.height
    const innerTextWidth = innerText.width

    innerText.setY(-innerTextHeight / 2 - 2)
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
