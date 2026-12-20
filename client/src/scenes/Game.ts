import Phaser from 'phaser'
import { templateById } from '../maps/templates'

// import { debugDraw } from '../utils/debug'
import { createCharacterAnims } from '../anims/CharacterAnims'

import Item from '../items/Item'
import Chair from '../items/Chair'
import Computer from '../items/Computer'
import Whiteboard from '../items/Whiteboard'
import VendingMachine from '../items/VendingMachine'
import '../characters/MyPlayer'
import '../characters/OtherPlayer'
import MyPlayer from '../characters/MyPlayer'
import OtherPlayer from '../characters/OtherPlayer'
import PlayerSelector from '../characters/PlayerSelector'
import Network from '../services/Network'
import { IPlayer } from '../../../types/IOfficeState'
import { PlayerBehavior } from '../../../types/PlayerBehavior'
import { ItemType } from '../../../types/Items'

import store from '../stores'
import { setFocused, setShowChat } from '../stores/ChatStore'
import { setNearbyPlayerId } from '../stores/UserStore'
import { phaserEvents, Event } from '../events/EventCenter'
import { NavKeys, Keyboard } from '../../../types/KeyboardState'
import { createZoneOverlays, getZoneAt, MeetingZone } from './MeetingZones'

// How close two people must be (in pixels) before they can talk or call. Tiles are 32 pixels.
const NEARBY_RANGE = 64
// A call ends only after people are this far beyond the range, so it does not flicker.
const CALL_END_MARGIN = 24

export default class Game extends Phaser.Scene {
  network!: Network
  private cursors!: NavKeys
  private keyE!: Phaser.Input.Keyboard.Key
  private keyR!: Phaser.Input.Keyboard.Key
  private map!: Phaser.Tilemaps.Tilemap
  myPlayer!: MyPlayer
  private playerSelector!: Phaser.GameObjects.Zone
  private otherPlayers!: Phaser.Physics.Arcade.Group
  private otherPlayerMap = new Map<string, OtherPlayer>()
  private nearbyPlayerId: string | null = null
  computerMap = new Map<string, Computer>()
  private whiteboardMap = new Map<string, Whiteboard>()
  private currentZone: MeetingZone | null = null
  private hoveredPlayerId: string | null = null

  constructor() {
    super('game')
  }

  registerKeys() {
    const keyboard = this.input.keyboard!
    this.cursors = {
      ...keyboard.createCursorKeys(),
      ...(keyboard.addKeys('W,S,A,D') as Keyboard),
    }

    // maybe we can have a dedicated method for adding keys if more keys are needed in the future
    this.keyE = keyboard.addKey('E')
    this.keyR = keyboard.addKey('R')
    keyboard.disableGlobalCapture()
    keyboard.on('keydown-ENTER', () => {
      store.dispatch(setShowChat(true))
      store.dispatch(setFocused(true))
    })
    keyboard.on('keydown-ESC', () => {
      store.dispatch(setShowChat(false))
    })
  }

  disableKeys() {
    this.input.keyboard!.enabled = false
  }

  enableKeys() {
    this.input.keyboard!.enabled = true
  }

  create(data: { network: Network; mapId?: string; spawn?: { x: number; y: number } }) {
    if (!data.network) {
      throw new Error('server instance missing')
    } else {
      this.network = data.network
    }

    createCharacterAnims(this.anims)

    this.map = this.make.tilemap({ key: templateById(data.mapId).tilemapKey })
    const FloorAndGround = this.map.addTilesetImage('FloorAndGround', 'tiles_wall')!

    const groundLayer = this.map.createLayer('Ground', FloorAndGround)!
    groundLayer.setCollisionByProperty({ collides: true })

    // debugDraw(groundLayer, this)

    this.myPlayer = this.add.myPlayer(data.spawn?.x ?? 705, data.spawn?.y ?? 500, 'adam', this.network.mySessionId)
    this.playerSelector = new PlayerSelector(this, 0, 0, 16, 16)

    // import chair objects from Tiled map to Phaser
    const chairs = this.physics.add.staticGroup({ classType: Chair })
    const chairLayer = this.map.getObjectLayer('Chair')!
    chairLayer.objects.forEach((chairObj) => {
      const item = this.addObjectFromTiled(chairs, chairObj, 'chairs', 'chair') as Chair
      // custom properties[0] is the object direction specified in Tiled
      item.itemDirection = chairObj.properties[0].value
    })

    // import computers objects from Tiled map to Phaser
    const computers = this.physics.add.staticGroup({ classType: Computer })
    const computerLayer = this.map.getObjectLayer('Computer')!
    computerLayer.objects.forEach((obj, i) => {
      const item = this.addObjectFromTiled(computers, obj, 'computers', 'computer') as Computer
      item.setDepth(item.y + item.height * 0.27)
      const id = `${i}`
      item.id = id
      this.computerMap.set(id, item)
    })

    // import whiteboards objects from Tiled map to Phaser
    const whiteboards = this.physics.add.staticGroup({ classType: Whiteboard })
    const whiteboardLayer = this.map.getObjectLayer('Whiteboard')!
    whiteboardLayer.objects.forEach((obj, i) => {
      const item = this.addObjectFromTiled(
        whiteboards,
        obj,
        'whiteboards',
        'whiteboard'
      ) as Whiteboard
      const id = `${i}`
      item.id = id
      this.whiteboardMap.set(id, item)
    })

    // import vending machine objects from Tiled map to Phaser
    const vendingMachines = this.physics.add.staticGroup({ classType: VendingMachine })
    const vendingMachineLayer = this.map.getObjectLayer('VendingMachine')!
    vendingMachineLayer.objects.forEach((obj, i) => {
      this.addObjectFromTiled(vendingMachines, obj, 'vendingmachines', 'vendingmachine')
    })

    // import other objects from Tiled map to Phaser
    this.addGroupFromTiled('Wall', 'tiles_wall', 'FloorAndGround', false)
    this.addGroupFromTiled('Objects', 'office', 'Modern_Office_Black_Shadow', false)
    this.addGroupFromTiled('ObjectsOnCollide', 'office', 'Modern_Office_Black_Shadow', true)
    this.addGroupFromTiled('GenericObjects', 'generic', 'Generic', false)
    this.addGroupFromTiled('GenericObjectsOnCollide', 'generic', 'Generic', true)
    this.addGroupFromTiled('Basement', 'basement', 'Basement', true)

    this.otherPlayers = this.physics.add.group({ classType: OtherPlayer })

    this.cameras.main.zoom = 1.5
    this.cameras.main.startFollow(this.myPlayer, true)

    this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], groundLayer)
    this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], vendingMachines)

    this.physics.add.overlap(
      this.playerSelector,
      [chairs, computers, whiteboards, vendingMachines],
      this.handleItemSelectorOverlap,
      undefined,
      this
    )

    // Draw meeting zone overlays
    createZoneOverlays(this)

    // register network event listeners
    this.network.onPlayerJoined(this.handlePlayerJoined, this)
    this.network.onPlayerLeft(this.handlePlayerLeft, this)
    this.network.onMyPlayerReady(this.handleMyPlayerReady, this)
    this.network.onMyPlayerVideoConnected(this.handleMyVideoConnected, this)
    this.network.onPlayerUpdated(this.handlePlayerUpdated, this)
    this.network.onItemUserAdded(this.handleItemUserAdded, this)
    this.network.onItemUserRemoved(this.handleItemUserRemoved, this)
    this.network.onChatMessageAdded(this.handleChatMessageAdded, this)

    // Players who joined before this scene started listening are drawn from the roster.
    for (const [sid, player] of this.network.rosterEntries()) this.handlePlayerJoined(player, sid)
  }

  private handleItemSelectorOverlap(playerSelector, selectionItem) {
    const currentItem = playerSelector.selectedItem as Item
    // currentItem is undefined if nothing was perviously selected
    if (currentItem) {
      // if the selection has not changed, do nothing
      if (currentItem === selectionItem || currentItem.depth >= selectionItem.depth) {
        return
      }
      // if selection changes, clear pervious dialog
      if (this.myPlayer.playerBehavior !== PlayerBehavior.SITTING) currentItem.clearDialogBox()
    }

    // set selected item and set up new dialog
    playerSelector.selectedItem = selectionItem
    selectionItem.onOverlapDialog()
  }

  private addObjectFromTiled(
    group: Phaser.Physics.Arcade.StaticGroup,
    object: Phaser.Types.Tilemaps.TiledObject,
    key: string,
    tilesetName: string
  ) {
    const actualX = object.x! + object.width! * 0.5
    const actualY = object.y! - object.height! * 0.5
    const obj = group
      .get(actualX, actualY, key, object.gid! - this.map.getTileset(tilesetName)!.firstgid)
      .setDepth(actualY)
    return obj
  }

  private addGroupFromTiled(
    objectLayerName: string,
    key: string,
    tilesetName: string,
    collidable: boolean
  ) {
    const group = this.physics.add.staticGroup()
    const objectLayer = this.map.getObjectLayer(objectLayerName)!
    objectLayer.objects.forEach((object) => {
      const actualX = object.x! + object.width! * 0.5
      const actualY = object.y! - object.height! * 0.5
      group
        .get(actualX, actualY, key, object.gid! - this.map.getTileset(tilesetName)!.firstgid)
        .setDepth(actualY)
    })
    if (this.myPlayer && collidable)
      this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], group)
  }

  // function to add a player to the otherPlayer group; each player is drawn once
  private handlePlayerJoined(newPlayer: IPlayer, id: string) {
    if (this.otherPlayerMap.has(id)) return
    const otherPlayer = this.add.otherPlayer(newPlayer.x, newPlayer.y, 'adam', id, newPlayer.name ?? '')
    this.otherPlayers.add(otherPlayer)
    this.otherPlayerMap.set(id, otherPlayer)
    // Catch the new sprite up on what the player was doing when it was drawn.
    if (newPlayer.anim) otherPlayer.updateOtherPlayer('anim', newPlayer.anim)
    if (newPlayer.status) otherPlayer.updateOtherPlayer('status', newPlayer.status)
    if (newPlayer.jobTitle) otherPlayer.updateOtherPlayer('jobTitle', newPlayer.jobTitle)
    // Call readiness is sent only when it changes, so a player who arrives later must get it here.
    if (newPlayer.readyToConnect) otherPlayer.updateOtherPlayer('readyToConnect', true)
    if (newPlayer.videoConnected) otherPlayer.updateOtherPlayer('videoConnected', true)
  }

  // function to remove the player who left from the otherPlayer group
  private handlePlayerLeft(id: string) {
    if (this.otherPlayerMap.has(id)) {
      const otherPlayer = this.otherPlayerMap.get(id)
      if (!otherPlayer) return
      this.otherPlayers.remove(otherPlayer, true, true)
      this.otherPlayerMap.delete(id)
    }
  }

  private handleMyPlayerReady() {
    this.myPlayer.readyToConnect = true
  }

  private handleMyVideoConnected() {
    this.myPlayer.videoConnected = true
  }

  // function to update target position upon receiving player updates
  private handlePlayerUpdated(field: string, value: number | string, id: string) {
    let otherPlayer = this.otherPlayerMap.get(id)
    if (!otherPlayer) {
      // An update can arrive before the player was drawn; draw them now from the roster.
      const known = this.network.getRosterPlayer(id)
      if (!known) return
      this.handlePlayerJoined(known, id)
      otherPlayer = this.otherPlayerMap.get(id)
    }
    otherPlayer?.updateOtherPlayer(field, value)
  }

  private handleItemUserAdded(playerId: string, itemId: string, itemType: ItemType) {
    if (itemType === ItemType.COMPUTER) {
      const computer = this.computerMap.get(itemId)
      computer?.addCurrentUser(playerId)
    } else if (itemType === ItemType.WHITEBOARD) {
      const whiteboard = this.whiteboardMap.get(itemId)
      whiteboard?.addCurrentUser(playerId)
    }
  }

  private handleItemUserRemoved(playerId: string, itemId: string, itemType: ItemType) {
    if (itemType === ItemType.COMPUTER) {
      const computer = this.computerMap.get(itemId)
      computer?.removeCurrentUser(playerId)
    } else if (itemType === ItemType.WHITEBOARD) {
      const whiteboard = this.whiteboardMap.get(itemId)
      whiteboard?.removeCurrentUser(playerId)
    }
  }

  private handleChatMessageAdded(playerId: string, content: string) {
    const otherPlayer = this.otherPlayerMap.get(playerId)
    otherPlayer?.updateDialogBubble(content)
  }

  update(t: number, dt: number) {
    if (this.myPlayer && this.network) {
      this.playerSelector.update(this.myPlayer, this.cursors)
      this.myPlayer.update(this.playerSelector, this.cursors, this.keyE, this.keyR, this.network)
      this.updateZoneDetection()
      this.updateHoverDetection()
      this.updateNearbyPlayer()
      // Calls follow distance, not touching: a call starts within range and ends once people part.
      for (const player of this.otherPlayerMap.values()) {
        player.updateCall(
          this.myPlayer,
          this.network.webRTC,
          NEARBY_RANGE,
          CALL_END_MARGIN,
          store.getState().user.playerUserIdMap[player.playerId]
        )
      }
    }
  }

  // The closest person within talking range. The office offers to talk to them.
  private updateNearbyPlayer() {
    let nearest: OtherPlayer | null = null
    let best = NEARBY_RANGE
    for (const player of this.otherPlayerMap.values()) {
      const d = Phaser.Math.Distance.Between(this.myPlayer.x, this.myPlayer.y, player.x, player.y)
      if (d < best) {
        best = d
        nearest = player
      }
    }
    const id = nearest?.playerId ?? null
    if (id !== this.nearbyPlayerId) {
      this.nearbyPlayerId = id
      store.dispatch(setNearbyPlayerId(id))
    }
  }

  private updateHoverDetection() {
    const pointer = this.input.activePointer
    let found: OtherPlayer | null = null
    for (const player of this.otherPlayerMap.values()) {
      if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, player.x, player.y) < 24) {
        found = player
        break
      }
    }
    const newId = found?.playerId ?? null
    if (newId !== this.hoveredPlayerId) {
      this.hoveredPlayerId = newId
      if (newId) {
        phaserEvents.emit(Event.SHOW_PLAYER_CARD, newId, pointer.x, pointer.y)
      } else {
        phaserEvents.emit(Event.HIDE_PLAYER_CARD)
      }
    } else if (newId && found) {
      // update position while hovering
      phaserEvents.emit(Event.SHOW_PLAYER_CARD, newId, pointer.x, pointer.y)
    }
  }

  private updateZoneDetection() {
    const zone = getZoneAt(this.myPlayer.x, this.myPlayer.y)
    const newId = zone?.id ?? null
    const oldId = this.currentZone?.id ?? null
    if (newId !== oldId) {
      if (this.currentZone) this.network.leaveZone()
      if (zone) this.network.enterZone(zone)
      this.currentZone = zone
    }
  }
}
