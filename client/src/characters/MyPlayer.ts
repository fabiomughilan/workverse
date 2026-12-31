import Phaser from 'phaser'
import PlayerSelector from './PlayerSelector'
import { PlayerBehavior } from '../../../types/PlayerBehavior'
import { sittingShiftData } from './Player'
import Player from './Player'
import Network from '../services/Network'
import Chair from '../items/Chair'
import Computer from '../items/Computer'
import Whiteboard from '../items/Whiteboard'

import { phaserEvents, Event } from '../events/EventCenter'
import store from '../stores'
import { pushPlayerJoinedMessage } from '../stores/ChatStore'
import { setMyCharacter } from '../stores/UserStore'
import { ItemType } from '../../../types/Items'
import { NavKeys } from '../../../types/KeyboardState'
import { JoystickMovement } from '../components/Joystick'
import { Point } from '../utils/pathfinding'

// 5 minutes of no movement → auto-away
const IDLE_TIMEOUT_MS = 5 * 60 * 1000

const WALK_SPEED = 200
// Close enough to a corner of the route to turn towards the next one.
const CORNER_REACHED = 3
// A walk that gets no closer for this long is blocked.
const WALK_STUCK_MS = 500

export type WalkEnd = 'arrived' | 'blocked' | 'cancelled'

export default class MyPlayer extends Player {
  private tapped: 'E' | 'R' | null = null
  private playContainerBody: Phaser.Physics.Arcade.Body
  private chairOnSit?: Chair
  // Where we stood before sitting down. Standing up goes back there, as the seat is solid.
  private stoodAt: Point | null = null
  public joystickMovement?: JoystickMovement
  private lastMoveTime = Date.now()
  private isAway = false
  // Last position sent to the server, and whether the last frame was a move.
  // Used to make sure the final stop position always reaches other players.
  private lastSentX = NaN
  private lastSentY = NaN
  private wasMoving = false
  private walk: { path: Point[]; onEnd: (end: WalkEnd) => void; closest: number; stuckMs: number } | null = null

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
    this.setNameText(name)
    phaserEvents.emit(Event.MY_PLAYER_NAME_CHANGE, name)
    store.dispatch(pushPlayerJoinedMessage(name))
  }

  // Changes how I look, in the pose I am in, so it also works while seated.
  setPlayerTexture(texture: string) {
    this.playerTexture = texture
    const [, ...pose] = this.anims.currentAnim!.key.split('_')
    this.anims.play([texture, ...pose].join('_'), true)
    store.dispatch(setMyCharacter(texture))
    phaserEvents.emit(Event.MY_PLAYER_TEXTURE_CHANGE, this.x, this.y, this.anims.currentAnim!.key)
  }

  // Follows a route without key presses. Any movement key cancels it.
  startWalk(path: Point[], onEnd: (end: WalkEnd) => void) {
    this.walk = { path: [...path], onEnd, closest: Infinity, stuckMs: 0 }
  }

  cancelWalk() {
    this.endWalk('cancelled')
  }

  private endWalk(end: WalkEnd) {
    const walk = this.walk
    this.walk = null
    walk?.onEnd(end)
  }

  facePoint(p: Point) {
    const dx = p.x - this.x
    const dy = p.y - this.y
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    this.play(`${this.playerTexture}_idle_${dir}`, true)
  }

  // Velocity towards the next corner of the route. Null once the walk is over.
  private walkVelocity(dt: number): Point | null {
    const walk = this.walk
    if (!walk) return null
    while (walk.path.length && Math.hypot(walk.path[0].x - this.x, walk.path[0].y - this.y) <= CORNER_REACHED) {
      walk.path.shift()
      walk.closest = Infinity
    }
    if (!walk.path.length) {
      this.endWalk('arrived')
      return null
    }
    const dx = walk.path[0].x - this.x
    const dy = walk.path[0].y - this.y
    const left = Math.hypot(dx, dy)
    if (left < walk.closest - 0.5) {
      walk.closest = left
      walk.stuckMs = 0
    } else {
      walk.stuckMs += dt
      if (walk.stuckMs > WALK_STUCK_MS) {
        this.endWalk('blocked')
        return null
      }
    }
    // Slow down for the last step, so a low frame rate does not carry the avatar past the corner.
    const speed = Math.min(WALK_SPEED, (left / dt) * 1000)
    return { x: (dx / left) * speed, y: (dy / left) * speed }
  }

  setPlayerJobTitle(jobTitle: string) {
    this.setJobTitleText(jobTitle)
    phaserEvents.emit(Event.MY_PLAYER_JOB_TITLE_CHANGE, jobTitle)
  }

  // Does what the key does, for a button on screen.
  tapKey(key: 'E' | 'R') {
    this.tapped = key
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
      network.setIdle(true)
    }
  }

  private resetIdleTimer(network: Network) {
    if (this.isAway) {
      this.isAway = false
      network.setIdle(false)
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
    const tapped = this.tapped
    this.tapped = null
    const pressedE = Phaser.Input.Keyboard.JustDown(keyE) || tapped === 'E'
    const pressedR = Phaser.Input.Keyboard.JustDown(keyR) || tapped === 'R'

    if (pressedR) {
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
        const chairItem = playerSelector.selectedChair
        if (pressedE && chairItem) {
          this.sitOn(chairItem, playerSelector, network)
          return
        }

        const speed = WALK_SPEED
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

        let currentSpeed = speed
        if (vx !== 0 || vy !== 0) {
          this.cancelWalk()
        } else {
          const step = this.walkVelocity(this.scene.game.loop.delta)
          if (step) {
            vx = step.x
            vy = step.y
            currentSpeed = Math.hypot(vx, vy)
            this.setDepth(this.y)
          }
        }

        this.setVelocity(vx, vy)
        this.body!.velocity.setLength(currentSpeed)
        this.playContainerBody.setVelocity(vx, vy)
        this.playContainerBody.velocity.setLength(currentSpeed)

        if (vx !== 0 || vy !== 0) {
          this.sendPosition(network)
          this.resetIdleTimer(network)
          this.wasMoving = true
        } else {
          this.checkIdleStatus(network)
        }

        // A route can lean slightly off its axis, so the longer side decides which way to face.
        if (Math.abs(vx) < Math.abs(vy) && this.walk) this.play(`${this.playerTexture}_run_${vy > 0 ? 'down' : 'up'}`, true)
        else if (vx > 0) this.play(`${this.playerTexture}_run_right`, true)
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
        if (pressedE) {
          this.standUp(playerSelector, network)
          playerSelector.update(this, cursors)
        }
        break
    }
  }

  // The chair I am sitting on.
  get seat(): Chair | undefined {
    return this.playerBehavior === PlayerBehavior.SITTING ? this.chairOnSit : undefined
  }

  sitOn(chair: Chair, playerSelector: PlayerSelector, network: Network) {
    this.stoodAt = { x: this.x, y: this.y }
    this.setSolid(false)
    this.scene.time.addEvent({
      delay: 10,
      callback: () => {
        this.setVelocity(0, 0)
        if (chair.itemDirection) {
          this.setPosition(
            chair.x + sittingShiftData[chair.itemDirection][0],
            chair.y + sittingShiftData[chair.itemDirection][1]
          ).setDepth(chair.depth + sittingShiftData[chair.itemDirection][2])
          this.playContainerBody.setVelocity(0, 0)
          this.playerContainer.setPosition(
            chair.x + sittingShiftData[chair.itemDirection][0],
            chair.y + sittingShiftData[chair.itemDirection][1] - 30
          )
        }
        this.play(`${this.playerTexture}_sit_${chair.itemDirection}`, true)
        if (chair.itemDirection === 'up') {
          playerSelector.setPosition(this.x, this.y - this.height)
        } else {
          playerSelector.setPosition(0, 0)
        }
        network.updatePlayer(this.x, this.y, this.anims.currentAnim!.key)
      },
      loop: false,
    })
    playerSelector.selectedItem = undefined
    playerSelector.selectedChair = undefined
    this.chairOnSit = chair
    this.playerBehavior = PlayerBehavior.SITTING
  }

  standUp(playerSelector: PlayerSelector, network: Network) {
    if (this.playerBehavior !== PlayerBehavior.SITTING) return
    const parts = this.anims.currentAnim!.key.split('_')
    parts[1] = 'idle'
    this.play(parts.join('_'), true)
    this.playerBehavior = PlayerBehavior.IDLE
    playerSelector.selectedItem = undefined
    if (this.stoodAt) {
      const { x, y } = this.stoodAt
      ;(this.body as Phaser.Physics.Arcade.Body).reset(x, y)
      this.playContainerBody.reset(x, y - 30)
      this.setDepth(y)
      this.stoodAt = null
    }
    this.setSolid(true)
    playerSelector.setPosition(this.x, this.y)
    this.sendPosition(network)
  }

  // While seated we are inside the solid seat, so nothing may push us out of it.
  private setSolid(solid: boolean) {
    this.body!.checkCollision.none = !solid
    this.playContainerBody.checkCollision.none = !solid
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
