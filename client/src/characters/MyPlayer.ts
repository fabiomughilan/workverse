import Phaser from 'phaser'
import PlayerSelector from './PlayerSelector'
import { PlayerBehavior } from '../../../types/PlayerBehavior'
import { sittingShiftData } from './Player'
import Player from './Player'
import Network from '../services/Network'
import Chair from '../items/Chair'
import Computer from '../items/Computer'
import Whiteboard from '../items/Whiteboard'
import { PlayerStatus } from '../../../types/PlayerStatus'

import { phaserEvents, Event } from '../events/EventCenter'
import store from '../stores'
import { pushPlayerJoinedMessage } from '../stores/ChatStore'
import { ItemType } from '../../../types/Items'
import { NavKeys } from '../../../types/KeyboardState'
import { JoystickMovement } from '../components/Joystick'

// 5 minutes of no movement → auto-away
const IDLE_TIMEOUT_MS = 5 * 60 * 1000

export default class MyPlayer extends Player {
  private playContainerBody: Phaser.Physics.Arcade.Body
  private chairOnSit?: Chair
  public joystickMovement?: JoystickMovement
  private lastMoveTime = Date.now()
  private isAway = false
  // Last position sent to the server, and whether the last frame was a move.
  // Used to make sure the final stop position always reaches other players.
  private lastSentX = NaN
  private lastSentY = NaN
  private wasMoving = false

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    id: string,
    frame?: string | number
  ) {
    super(scene, x, y, texture, id, frame)
    this.playContainerBody = this.playerContainer.body as Phaser.Physics.Arcade.Body
  }

  setPlayerName(name: string) {
    this.playerName.setText(name)
    phaserEvents.emit(Event.MY_PLAYER_NAME_CHANGE, name)
    store.dispatch(pushPlayerJoinedMessage(name))
  }

  setPlayerTexture(texture: string) {
    this.playerTexture = texture
    this.anims.play(`${this.playerTexture}_idle_down`, true)
    phaserEvents.emit(Event.MY_PLAYER_TEXTURE_CHANGE, this.x, this.y, this.anims.currentAnim!.key)
  }

  setPlayerStatus(status: PlayerStatus) {
    this.setStatusBadge(status)
    phaserEvents.emit(Event.MY_PLAYER_STATUS_CHANGE, status)
  }

  setPlayerJobTitle(jobTitle: string) {
    this.setJobTitleText(jobTitle)
    phaserEvents.emit(Event.MY_PLAYER_JOB_TITLE_CHANGE, jobTitle)
  }

  handleJoystickMovement(movement: JoystickMovement) {
    this.joystickMovement = movement
  }

  private sendPosition(network: Network) {
    this.lastSentX = this.x
    this.lastSentY = this.y
    network.updatePlayer(this.x, this.y, this.anims.currentAnim!.key)
  }

  private checkIdleStatus(network: Network) {
    const now = Date.now()
    if (!this.isAway && now - this.lastMoveTime > IDLE_TIMEOUT_MS) {
      this.isAway = true
      this.setPlayerStatus(PlayerStatus.AWAY)
      network.updateStatus(PlayerStatus.AWAY)
    }
  }

  private resetIdleTimer(network: Network) {
    if (this.isAway) {
      this.isAway = false
      this.setPlayerStatus(PlayerStatus.AVAILABLE)
      network.updateStatus(PlayerStatus.AVAILABLE)
    }
    this.lastMoveTime = Date.now()
  }

  update(
    playerSelector: PlayerSelector,
    cursors: NavKeys,
    keyE: Phaser.Input.Keyboard.Key,
    keyR: Phaser.Input.Keyboard.Key,
    network: Network
  ) {
    if (!cursors) return

    const item = playerSelector.selectedItem

    if (Phaser.Input.Keyboard.JustDown(keyR)) {
      switch (item?.itemType) {
        case ItemType.COMPUTER:
          const computer = item as Computer
          computer.openDialog(this.playerId, network)
          break
        case ItemType.WHITEBOARD:
          const whiteboard = item as Whiteboard
          whiteboard.openDialog(network)
          break
      }
    }

    switch (this.playerBehavior) {
      case PlayerBehavior.IDLE: {
        if (Phaser.Input.Keyboard.JustDown(keyE) && item?.itemType === ItemType.CHAIR) {
          const chairItem = item as Chair
          this.scene.time.addEvent({
            delay: 10,
            callback: () => {
              this.setVelocity(0, 0)
              if (chairItem.itemDirection) {
                this.setPosition(
                  chairItem.x + sittingShiftData[chairItem.itemDirection][0],
                  chairItem.y + sittingShiftData[chairItem.itemDirection][1]
                ).setDepth(chairItem.depth + sittingShiftData[chairItem.itemDirection][2])
                this.playContainerBody.setVelocity(0, 0)
                this.playerContainer.setPosition(
                  chairItem.x + sittingShiftData[chairItem.itemDirection][0],
                  chairItem.y + sittingShiftData[chairItem.itemDirection][1] - 30
                )
              }
              this.play(`${this.playerTexture}_sit_${chairItem.itemDirection}`, true)
              playerSelector.selectedItem = undefined
              if (chairItem.itemDirection === 'up') {
                playerSelector.setPosition(this.x, this.y - this.height)
              } else {
                playerSelector.setPosition(0, 0)
              }
              network.updatePlayer(this.x, this.y, this.anims.currentAnim!.key)
            },
            loop: false,
          })
          chairItem.clearDialogBox()
          chairItem.setDialogBox('Press E to leave')
          this.chairOnSit = chairItem
          this.playerBehavior = PlayerBehavior.SITTING
          return
        }

        const speed = 200
        let vx = 0
        let vy = 0
        let joystickLeft = false
        let joystickRight = false
        let joystickUp = false
        let joystickDown = false

        if (this.joystickMovement?.isMoving) {
          joystickLeft = this.joystickMovement.direction.left
          joystickRight = this.joystickMovement.direction.right
          joystickUp = this.joystickMovement.direction.up
          joystickDown = this.joystickMovement.direction.down
        }

        if (cursors.left?.isDown || cursors.A?.isDown || joystickLeft) vx -= speed
        if (cursors.right?.isDown || cursors.D?.isDown || joystickRight) vx += speed
        if (cursors.up?.isDown || cursors.W?.isDown || joystickUp) { vy -= speed; this.setDepth(this.y) }
        if (cursors.down?.isDown || cursors.S?.isDown || joystickDown) { vy += speed; this.setDepth(this.y) }

        this.setVelocity(vx, vy)
        this.body!.velocity.setLength(speed)
        this.playContainerBody.setVelocity(vx, vy)
        this.playContainerBody.velocity.setLength(speed)

        if (vx !== 0 || vy !== 0) {
          this.sendPosition(network)
          this.resetIdleTimer(network)
          this.wasMoving = true
        } else {
          this.checkIdleStatus(network)
        }

        if (vx > 0) this.play(`${this.playerTexture}_run_right`, true)
        else if (vx < 0) this.play(`${this.playerTexture}_run_left`, true)
        else if (vy > 0) this.play(`${this.playerTexture}_run_down`, true)
        else if (vy < 0) this.play(`${this.playerTexture}_run_up`, true)
        else {
          const parts = this.anims.currentAnim!.key.split('_')
          parts[1] = 'idle'
          const newAnim = parts.join('_')
          if (this.anims.currentAnim!.key !== newAnim) {
            this.play(parts.join('_'), true)
            this.sendPosition(network)
          }
        }

        // The frame the player stops, send the final position once, even if the animation did not change.
        if (vx === 0 && vy === 0 && (this.wasMoving || this.x !== this.lastSentX || this.y !== this.lastSentY)) {
          this.sendPosition(network)
          this.wasMoving = false
        }
        break
      }

      case PlayerBehavior.SITTING:
        if (Phaser.Input.Keyboard.JustDown(keyE)) {
          const parts = this.anims.currentAnim!.key.split('_')
          parts[1] = 'idle'
          this.play(parts.join('_'), true)
          this.playerBehavior = PlayerBehavior.IDLE
          this.chairOnSit?.clearDialogBox()
          playerSelector.setPosition(this.x, this.y)
          playerSelector.update(this, cursors)
          network.updatePlayer(this.x, this.y, this.anims.currentAnim!.key)
        }
        break
    }
  }
}

declare global {
  namespace Phaser.GameObjects {
    interface GameObjectFactory {
      myPlayer(x: number, y: number, texture: string, id: string, frame?: string | number): MyPlayer
    }
  }
}

Phaser.GameObjects.GameObjectFactory.register(
  'myPlayer',
  function (
    this: Phaser.GameObjects.GameObjectFactory,
    x: number,
    y: number,
    texture: string,
    id: string,
    frame?: string | number
  ) {
    const sprite = new MyPlayer(this.scene, x, y, texture, id, frame)
    this.displayList.add(sprite)
    this.updateList.add(sprite)
    this.scene.physics.world.enableBody(sprite, Phaser.Physics.Arcade.DYNAMIC_BODY)
    const collisionScale = [0.5, 0.2]
    sprite.body!
      .setSize(sprite.width * collisionScale[0], sprite.height * collisionScale[1])
      .setOffset(sprite.width * (1 - collisionScale[0]) * 0.5, sprite.height * (1 - collisionScale[1]))
    return sprite
  }
)
