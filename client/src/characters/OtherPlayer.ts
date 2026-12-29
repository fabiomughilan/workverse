import Phaser from 'phaser'
import Player from './Player'
import MyPlayer from './MyPlayer'
import { sittingShiftData } from './Player'
import WebRTC from '../web/WebRTC'
import { IStatusNote } from '../../../types/IOfficeState'

export default class OtherPlayer extends Player {
  private targetPosition: [number, number]
  private lastUpdateTimestamp?: number
  private connectionBufferTime = 0
  private playContainerBody: Phaser.Physics.Arcade.Body
  private myPlayer?: MyPlayer

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    id: string,
    name: string,
    frame?: string | number
  ) {
    super(scene, x, y, texture, id, frame)
    this.targetPosition = [x, y]
    this.playerName.setText(name)
    this.playContainerBody = this.playerContainer.body as Phaser.Physics.Arcade.Body
  }

  // Calls are addressed by user id, the same id each side registers with WebRTC.
  // A call starts once the two are within talking range. It then stays up after they walk apart;
  // only Cut call ends it.
  makeCall(myPlayer: MyPlayer, webRTC: WebRTC, otherUserId: string) {
    this.myPlayer = myPlayer
    const myPlayerId = myPlayer.playerId
    if (
      !webRTC.isCalling(otherUserId) &&
      !webRTC.hasHungUp(otherUserId) &&
      this.connectionBufferTime >= 750 &&
      myPlayer.readyToConnect &&
      this.readyToConnect &&
      myPlayer.videoConnected &&
      myPlayerId > otherUserId
    ) {
      webRTC.connectToNewUser(otherUserId)
      this.connectionBufferTime = 0
    }
  }

  // Called every frame for each other player. Starts a call inside the range. Outside it, the
  // hang-up block is lifted, so stepping back into range later can start a new call.
  updateCall(myPlayer: MyPlayer, webRTC: WebRTC | undefined, range: number, otherUserId: string | undefined) {
    if (!webRTC || !otherUserId) return
    const distance = Phaser.Math.Distance.Between(myPlayer.x, myPlayer.y, this.x, this.y)
    if (distance <= range) {
      this.makeCall(myPlayer, webRTC, otherUserId)
    } else {
      webRTC.clearHungUp(otherUserId)
    }
  }

  updateOtherPlayer(field: string, value: number | string | boolean | IStatusNote) {
    switch (field) {
      case 'name':
        if (typeof value === 'string') this.playerName.setText(value)
        break
      case 'x':
        if (typeof value === 'number') this.targetPosition[0] = value
        break
      case 'y':
        if (typeof value === 'number') this.targetPosition[1] = value
        break
      case 'anim':
        if (typeof value === 'string') this.anims.play(value, true)
        break
      case 'readyToConnect':
        if (typeof value === 'boolean') this.readyToConnect = value
        break
      case 'videoConnected':
        if (typeof value === 'boolean') this.videoConnected = value
        break
      case 'status':
        if (typeof value === 'string') this.setStatusBadge(value)
        break
      case 'statusNote':
        if (typeof value === 'object') this.setStatusNote(value)
        break
      case 'jobTitle':
        if (typeof value === 'string') this.setJobTitleText(value)
        break
    }
  }

  destroy(fromScene?: boolean) {
    this.playerContainer.destroy()
    super.destroy(fromScene)
  }

  preUpdate(t: number, dt: number) {
    super.preUpdate(t, dt)

    if (this.lastUpdateTimestamp && t - this.lastUpdateTimestamp > 750) {
      this.lastUpdateTimestamp = t
      this.x = this.targetPosition[0]
      this.y = this.targetPosition[1]
      this.playerContainer.x = this.targetPosition[0]
      this.playerContainer.y = this.targetPosition[1] - 30
      return
    }

    this.lastUpdateTimestamp = t
    this.setDepth(this.y)
    const animParts = this.anims.currentAnim!.key.split('_')
    const animState = animParts[1]
    if (animState === 'sit') {
      const animDir = animParts[2]
      const sittingShift = sittingShiftData[animDir]
      if (sittingShift) this.setDepth(this.depth + sittingShiftData[animDir][2])
    }

    const speed = 200
    const delta = (speed / 1000) * dt
    let dx = this.targetPosition[0] - this.x
    let dy = this.targetPosition[1] - this.y

    if (Math.abs(dx) < delta) { this.x = this.targetPosition[0]; this.playerContainer.x = this.targetPosition[0]; dx = 0 }
    if (Math.abs(dy) < delta) { this.y = this.targetPosition[1]; this.playerContainer.y = this.targetPosition[1] - 30; dy = 0 }

    let vx = 0
    let vy = 0
    if (dx > 0) vx += speed
    else if (dx < 0) vx -= speed
    if (dy > 0) vy += speed
    else if (dy < 0) vy -= speed

    this.setVelocity(vx, vy)
    this.body!.velocity.setLength(speed)
    this.playContainerBody.setVelocity(vx, vy)
    this.playContainerBody.velocity.setLength(speed)

    this.connectionBufferTime += dt
  }
}

declare global {
  namespace Phaser.GameObjects {
    interface GameObjectFactory {
      otherPlayer(x: number, y: number, texture: string, id: string, name: string, frame?: string | number): OtherPlayer
    }
  }
}

Phaser.GameObjects.GameObjectFactory.register(
  'otherPlayer',
  function (
    this: Phaser.GameObjects.GameObjectFactory,
    x: number,
    y: number,
    texture: string,
    id: string,
    name: string,
    frame?: string | number
  ) {
    const sprite = new OtherPlayer(this.scene, x, y, texture, id, name, frame)
    this.displayList.add(sprite)
    this.updateList.add(sprite)
    this.scene.physics.world.enableBody(sprite, Phaser.Physics.Arcade.DYNAMIC_BODY)
    const collisionScale = [6, 4]
    sprite.body!
      .setSize(sprite.width * collisionScale[0], sprite.height * collisionScale[1])
      .setOffset(sprite.width * (1 - collisionScale[0]) * 0.5, sprite.height * (1 - collisionScale[1]) * 0.5 + 17)
    return sprite
  }
)
