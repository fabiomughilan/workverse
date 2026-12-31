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
import MyPlayer, { WalkEnd } from '../characters/MyPlayer'
import OtherPlayer from '../characters/OtherPlayer'
import PlayerSelector from '../characters/PlayerSelector'
import Network from '../services/Network'
import { IPlayer, IStatusNote } from '../../../types/IOfficeState'
import { ChosenStatus } from '../utils/status'
import { saveZoom, ZOOM_CHANGED, ZOOM_LEVELS } from '../utils/zoom'
import { buildWalkGrid, findPathBeside, findPathTo, Point, Rect, standingSpot, WalkGrid } from '../utils/pathfinding'
import { PlayerBehavior } from '../../../types/PlayerBehavior'
import { ItemType } from '../../../types/Items'

import store from '../stores'
import { UPRIGHT } from '../theme/workspace'
import { setFocused, setShowChat } from '../stores/ChatStore'
import { setKeyHints } from '../stores/HintStore'
import { setNearbyPlayerId, setOfficeZoom, setWalkingToId } from '../stores/UserStore'
import { addToast } from '../stores/ToastStore'
import { setDeskSeat, setDesksHere } from '../stores/DeskStore'
import { phaserEvents, Event } from '../events/EventCenter'
import { NavKeys, Keyboard } from '../../../types/KeyboardState'
import type { Office } from '../studio/layout'
import { groundCanvas } from '../studio/render'
import DeskPlates, { facesDesk, isSeated } from './DeskPlates'
import { addSpotMarker } from './SpotMarker'
import { createZoneOverlays, getZoneAt, zonesForMap, MeetingZone } from './MeetingZones'

// How close two people must be (in pixels) before they can talk or call. Tiles are 32 pixels.
const NEARBY_RANGE = 64
// How close the pointer must be to a person to point at them.
const POINTER_RANGE = 24
// When the person being walked to has moved this far, the route is planned again.
const REPLAN_DISTANCE = 48
// How much scrolling takes the zoom one level on, and the shortest time between two levels, so one
// swipe on a trackpad does not run through all of them.
const WHEEL_STEP = 80
const WHEEL_PAUSE_MS = 200
// How far two fingers move apart, or together, for one level.
const PINCH_STEP = 1.3
// Room on screen past the walls, so the bottom bar does not cover someone standing at the edge.
const EDGE_ROOM = 110
// On a phone the workspace's own bar is under the controls as well.
const PHONE_BAR = 74
const TILE = 32
// A press that moves further than this is not a click.
const CLICK_SLOP = 10

// Somewhere a click walks to. The square is drawn around `mark`.
interface Spot {
  mark: Point
  to: Point
  // Sit down here on arrival.
  chair?: Chair
}

const seatSpot = (chair: Chair): Spot => ({ chair, to: { x: chair.x, y: chair.y - 4 }, mark: { x: chair.x, y: chair.y + 13 } })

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
  private zones: MeetingZone[] = []
  private currentZone: MeetingZone | null = null
  private hoveredPlayerId: string | null = null
  private seats!: Phaser.Physics.Arcade.StaticGroup
  private mapSize = { w: 0, h: 0 }
  private solids: Rect[] = []
  private walkGrid?: WalkGrid
  private view = { zoom: 0, w: 0, h: 0 }
  private wheel = { sum: 0, at: 0 }
  private pinchFrom: number | null = null
  private walkTarget: { id: string; seenAt: Point; retried: boolean } | null = null
  private walkSpot: (Spot & { retried: boolean }) | null = null
  private chairs: Chair[] = []
  // Tables and computers. A seat that faces one is a desk.
  private deskTops: Rect[] = []
  private deskPlates!: DeskPlates
  private markSpot!: (at: Point | null) => void
  private clicking = false
  private inMeeting = false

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
    keyboard.on('keydown', (e: KeyboardEvent) => {
      // With Ctrl or Cmd these zoom the browser itself.
      if (e.ctrlKey || e.metaKey) return
      if (e.key === '+' || e.key === '=') this.zoomBy(1)
      else if (e.key === '-') this.zoomBy(-1)
    })
  }

  disableKeys() {
    // A key held now would never report its release, and the avatar would keep running.
    this.input.keyboard!.resetKeys()
    this.input.keyboard!.enabled = false
  }

  enableKeys() {
    this.input.keyboard!.enabled = !this.inMeeting
  }

  // The meeting covers the office, so no text box in it may give the keys back.
  setInMeeting(inMeeting: boolean) {
    this.inMeeting = inMeeting
    if (inMeeting) this.disableKeys()
    else this.enableKeys()
  }

  create(data: { network: Network; mapId?: string; spawn?: { x: number; y: number }; office?: Office }) {
    if (!data.network) {
      throw new Error('server instance missing')
    } else {
      this.network = data.network
    }

    // Before anything is drawn, as names and hints size themselves by it.
    this.view = { zoom: 0, w: 0, h: 0 }
    this.cameras.main.setZoom(store.getState().user.officeZoom)

    createCharacterAnims(this.anims)
    this.solids = []
    this.walkGrid = undefined
    this.walkTarget = null
    this.walkSpot = null
    this.chairs = []
    this.deskTops = []

    this.myPlayer = this.add.myPlayer(data.spawn?.x ?? 705, data.spawn?.y ?? 500, 'adam', this.network.mySessionId)
    this.playerSelector = new PlayerSelector(this, 0, 0, 16, 16)

    // The seat itself is solid, so you stop beside it. The chair's own body is larger: it is the
    // area where E sits down.
    this.seats = this.physics.add.staticGroup()
    this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], this.seats)
    this.computerMap.clear()
    this.whiteboardMap.clear()
    const items = data.office ? this.createStudioOffice(data.office) : this.createTiledOffice(data.mapId)
    for (const chair of this.chairs) if (!facesDesk(chair, this.deskTops)) chair.deskId = undefined
    const desks = this.chairs.filter((c) => c.deskId)
    this.deskPlates = new DeskPlates(this, desks)
    this.markSpot = addSpotMarker(this)
    store.dispatch(setDesksHere(desks.map((c) => c.deskId!)))

    this.otherPlayers = this.physics.add.group({ classType: OtherPlayer })

    this.cameras.main.startFollow(this.myPlayer, true)

    this.physics.add.overlap(
      this.playerSelector,
      items,
      this.handleItemSelectorOverlap,
      undefined,
      this
    )

    // Draw meeting zone overlays
    this.zones = zonesForMap(templateById(data.mapId).id)
    createZoneOverlays(this, this.zones)

    // Clicking a person opens their card; clicking anywhere else in the office closes it.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const player = this.playerAtPointer(pointer)
      if (player) phaserEvents.emit(Event.PIN_PLAYER_CARD, player.playerId, pointer.x, pointer.y)
      else phaserEvents.emit(Event.UNPIN_PLAYER_CARD)
      this.clicking = !player && pointer.leftButtonDown()
    })
    // Walking starts when the button or finger comes up, so a pinch does not send you off.
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const spot = this.clicking && pointer.getDistance() < CLICK_SLOP ? this.spotAt(pointer) : null
      this.clicking = false
      if (spot) this.walkToSpot(spot)
    })

    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      // A pinch on a trackpad arrives as small scrolls with Ctrl held.
      this.scrollZoom((pointer.event as WheelEvent).ctrlKey ? dy * 5 : dy)
    })
    // The second finger of a pinch.
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(1)

    // register network event listeners
    phaserEvents.on(Event.MY_PLAYER_STATUS_CHANGE, this.handleMyStatusChange, this)
    this.network.onPlayerJoined(this.handlePlayerJoined, this)
    this.network.onPlayerLeft(this.handlePlayerLeft, this)
    this.network.onMyPlayerReady(this.handleMyPlayerReady, this)
    this.network.onMyPlayerVideoConnected(this.handleMyVideoConnected, this)
    this.network.onPlayerUpdated(this.handlePlayerUpdated, this)
    this.network.onItemUserAdded(this.handleItemUserAdded, this)
    this.network.onItemUserRemoved(this.handleItemUserRemoved, this)
    phaserEvents.on(Event.ITEM_USERS_CLEARED, this.handleItemUsersCleared, this)
    this.network.onChatMessageAdded(this.handleChatMessageAdded, this)

    // Players who joined before this scene started listening are drawn from the roster.
    for (const [sid, player] of this.network.rosterEntries()) this.handlePlayerJoined(player, sid)
  }

  // Draws an office made in Tiled. Returns the things people can use.
  private createTiledOffice(mapId?: string) {
    this.map = this.make.tilemap({ key: templateById(mapId).tilemapKey })
    this.mapSize = { w: this.map.widthInPixels, h: this.map.heightInPixels }
    const FloorAndGround = this.map.addTilesetImage('FloorAndGround', 'tiles_wall')!

    const groundLayer = this.map.createLayer('Ground', FloorAndGround)!
    groundLayer.setCollisionByProperty({ collides: true })

    // Rugs lie on the floor, so they need no collision. Not every map has them.
    if (this.map.getLayer('Rugs')) {
      this.map.createLayer('Rugs', this.map.addTilesetImage('Generic', 'generic')!)
    }

    // The ground only fills the building, so an empty tile is as solid as a wall for route finding.
    groundLayer.forEachTile((tile) => {
      if (tile.index === -1 || tile.collides) this.solids.push({ x: tile.pixelX, y: tile.pixelY, w: tile.width, h: tile.height })
    })

    // import chair objects from Tiled map to Phaser
    const chairs = this.physics.add.staticGroup({ classType: Chair })
    const chairLayer = this.map.getObjectLayer('Chair')!
    chairLayer.objects.forEach((chairObj) => {
      const item = this.addObjectFromTiled(chairs, chairObj, 'chairs', 'chair') as Chair
      // custom properties[0] is the object direction specified in Tiled
      item.itemDirection = chairObj.properties[0].value
      item.deskId = `${templateById(mapId).id}:${Math.round(chairObj.x!)},${Math.round(chairObj.y!)}`
      this.addSeat(item)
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
      this.deskTops.push({ x: obj.x!, y: obj.y! - obj.height!, w: obj.width!, h: obj.height! })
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
      this.addSolid(obj)
    })

    // import other objects from Tiled map to Phaser
    this.addGroupFromTiled('Wall', 'tiles_wall', 'FloorAndGround', false)
    this.addGroupFromTiled('Objects', 'office', 'Modern_Office_Black_Shadow', false)
    this.addGroupFromTiled('ObjectsOnCollide', 'office', 'Modern_Office_Black_Shadow', true)
    this.addGroupFromTiled('GenericObjects', 'generic', 'Generic', false)
    this.addGroupFromTiled('GenericObjectsOnCollide', 'generic', 'Generic', true)
    this.addGroupFromTiled('Basement', 'basement', 'Basement', true)
    if (this.map.getObjectLayer('Library')) this.addGroupFromTiled('Library', 'library', 'Library', true)

    this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], groundLayer)
    this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], vendingMachines)
    return [chairs, computers, whiteboards, vendingMachines]
  }

  // Draws an office made in the Studio. Returns the things people can use.
  private createStudioOffice(office: Office) {
    this.mapSize = { w: office.width, h: office.height }
    if (this.textures.exists('studio_ground')) this.textures.remove('studio_ground')
    this.textures.addCanvas('studio_ground', groundCanvas(office.grid))
    this.add.image(0, 0, 'studio_ground').setOrigin(0).setDepth(-1)

    const chairs = this.physics.add.staticGroup({ classType: Chair })
    const computers = this.physics.add.staticGroup({ classType: Computer })
    const whiteboards = this.physics.add.staticGroup({ classType: Whiteboard })
    const vendingMachines = this.physics.add.staticGroup({ classType: VendingMachine })
    // The server knows computers and whiteboards by number, so everyone must count them in the saved
    // order, which is the order of the object ids.
    const numbers = (as: string) => {
      const ids = office.sprites.filter((s) => s.as === as).map((s) => s.objectId).sort((a, b) => a - b)
      return (objectId: number) => `${ids.indexOf(objectId)}`
    }
    const computerNumber = numbers('computer')
    const whiteboardNumber = numbers('whiteboard')

    for (const s of office.sprites) {
      const { width: w, height: h } = this.textures.getFrame('studio', s.frame)
      if (s.as === 'computer' || s.frame.startsWith('desk-')) this.deskTops.push({ x: s.x, y: s.y, w, h })
      if (!s.as) {
        this.add.image(s.x, s.y, 'studio', s.frame).setOrigin(0).setDepth(s.depth)
        continue
      }
      const make = <T extends Item>(group: Phaser.Physics.Arcade.StaticGroup) =>
        group.get(s.x + w / 2, s.y + h / 2, 'studio', s.frame).setDepth(s.depth) as T
      if (s.as === 'seat') {
        const chair = make<Chair>(chairs)
        chair.itemDirection = s.dir
        chair.deskId = `team:${s.objectId}`
        this.addSeat(chair)
      } else if (s.as === 'computer') {
        const computer = make<Computer>(computers)
        computer.id = computerNumber(s.objectId)
        this.computerMap.set(computer.id, computer)
      } else if (s.as === 'whiteboard') {
        const whiteboard = make<Whiteboard>(whiteboards)
        whiteboard.id = whiteboardNumber(s.objectId)
        this.whiteboardMap.set(whiteboard.id, whiteboard)
      } else make(vendingMachines)
    }

    const walls = this.physics.add.staticGroup()
    for (const b of office.solids) walls.add(this.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h))
    this.solids.push(...office.solids)
    this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], walls)
    this.cameras.main.setBackgroundColor('#c3dcc3')
    return [chairs, computers, whiteboards, vendingMachines]
  }

  private addSeat(chair: Chair) {
    const seat = chair.seatBox()
    this.seats.add(this.add.zone(seat.x + seat.w / 2, seat.y + seat.h / 2, seat.w, seat.h))
    this.solids.push(seat)
    this.chairs.push(chair)
  }

  private handleItemSelectorOverlap(playerSelector, selectionItem) {
    if (selectionItem.itemType === ItemType.CHAIR) {
      this.selectChair(selectionItem as Chair)
      return
    }
    const currentItem = playerSelector.selectedItem as Item
    // currentItem is undefined if nothing was perviously selected
    if (currentItem) {
      // if the selection has not changed, do nothing
      if (currentItem === selectionItem || currentItem.depth >= selectionItem.depth) {
        return
      }
    }

    playerSelector.selectedItem = selectionItem
  }

  // Chairs are chosen apart from computers and whiteboards, so E sits down even at a desk.
  private selectChair(chair: Chair) {
    if (this.myPlayer.playerBehavior === PlayerBehavior.SITTING) return
    const selector = this.playerSelector as PlayerSelector
    const current = selector.selectedChair
    if (current === chair) return
    if (current) {
      const distance = Phaser.Math.Distance.BetweenPoints
      if (distance(selector, current) <= distance(selector, chair)) return
    }
    selector.selectedChair = chair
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
      if (collidable) this.addSolid(object)
    })
    if (this.myPlayer && collidable)
      this.physics.add.collider([this.myPlayer, this.myPlayer.playerContainer], group)
  }

  // Remembers something that blocks the way, for route finding. Tiled anchors objects at the bottom left.
  private addSolid(object: Phaser.Types.Tilemaps.TiledObject) {
    this.solids.push({ x: object.x!, y: object.y! - object.height!, w: object.width!, h: object.height! })
  }

  private handleMyStatusChange({ status, note }: ChosenStatus) {
    this.myPlayer.setStatusBadge(status)
    this.myPlayer.setStatusNote(note)
  }

  // Walk my avatar to a spot beside this person. Movement keys, or stopWalking, cancel it.
  walkToPlayer(id: string) {
    const target = this.otherPlayerMap.get(id)
    if (!target) return
    // The route starts beside the seat, not in it.
    this.myPlayer.standUp(this.playerSelector as PlayerSelector, this.network)
    this.walkSpot = null
    this.walkTarget = { id, seenAt: { x: target.x, y: target.y }, retried: false }
    store.dispatch(setWalkingToId(id))
    this.planWalk(target)
  }

  stopWalking() {
    this.myPlayer.cancelWalk()
  }

  private grid() {
    return (this.walkGrid ??= buildWalkGrid(this.mapSize.w, this.mapSize.h, this.solids))
  }

  // What a click here would walk to: a seat, or the floor tile. Null on walls and furniture.
  private spotAt(pointer: Phaser.Input.Pointer): Spot | null {
    if (!store.getState().user.loggedIn) return null
    // The office can move under a pointer that stays still.
    pointer.updateWorldPoint(this.cameras.main)
    const { worldX: x, worldY: y } = pointer
    const chair = this.chairs.find((c) => Math.abs(x - c.x) <= TILE / 2 && y >= c.y - 14 && y <= c.y + 30)
    if (chair) return chair === this.myPlayer.seat ? null : seatSpot(chair)
    const tile = { x: Math.floor(x / TILE) * TILE, y: Math.floor(y / TILE) * TILE }
    if (x < 0 || y < 0 || x >= this.mapSize.w || y >= this.mapSize.h) return null
    const to = standingSpot(this.grid(), tile)
    return to && { mark: { x: tile.x + TILE / 2, y: tile.y + TILE / 2 }, to }
  }

  private walkToSpot(spot: Spot) {
    this.myPlayer.standUp(this.playerSelector as PlayerSelector, this.network)
    this.finishWalk()
    this.walkSpot = { ...spot, retried: false }
    this.planSpotWalk()
  }

  private planSpotWalk() {
    const { to, chair } = this.walkSpot!
    const path = (chair ? findPathBeside : findPathTo)(this.grid(), this.myPlayer, to)
    if (!path) {
      this.myPlayer.cancelWalk()
      this.walkSpot = null
      store.dispatch(addToast({ type: 'info', message: 'There is no way to walk there' }))
      return
    }
    this.myPlayer.startWalk(path, (end) => {
      if (end === 'blocked' && this.walkSpot && !this.walkSpot.retried) {
        this.walkSpot.retried = true
        this.planSpotWalk()
        return
      }
      this.walkSpot = null
      const taken = chair && [...this.otherPlayerMap.values()].some((p) => isSeated(p, chair))
      if (end === 'arrived' && chair && !taken) this.myPlayer.sitOn(chair, this.playerSelector as PlayerSelector, this.network)
    })
  }

  walkToMyDesk() {
    const { myDesk } = store.getState().desk
    const chair = this.chairs.find((c) => c.deskId && c.deskId === myDesk)
    if (chair && chair !== this.myPlayer.seat) this.walkToSpot(seatSpot(chair))
  }

  // Where to put something over my head, in pixels from the corner of the office on screen.
  overMyHead(): Point {
    const { worldView, zoom } = this.cameras.main
    return { x: (this.myPlayer.x - worldView.x) * zoom, y: (this.myPlayer.overheadTop() - worldView.y) * zoom }
  }

  private updateDesks() {
    const { owners, myDesk, seat } = store.getState().desk
    this.deskPlates.update(owners, myDesk, [this.myPlayer, ...this.otherPlayerMap.values()])
    const sitting = this.myPlayer.seat?.deskId ?? null
    if (sitting !== seat) store.dispatch(setDeskSeat(sitting))
  }

  // What E and R do here, for the hints in the corner.
  private updateKeyHints() {
    const { selectedChair, selectedItem } = this.playerSelector as PlayerSelector
    const e = this.myPlayer.seat ? 'Stand up' : selectedChair ? 'Sit down' : null
    let r: string | null = null
    if (selectedItem instanceof Computer) r = selectedItem.currentUsers.size ? 'Join computer' : 'Use computer'
    else if (selectedItem instanceof Whiteboard) r = selectedItem.currentUsers.size ? 'Join whiteboard' : 'Use whiteboard'
    const shown = store.getState().hint
    if (e !== shown.e || r !== shown.r) store.dispatch(setKeyHints({ e, r }))
  }

  // The square under the pointer, or where I am walking to. Fingers have no pointer to show.
  private updateMarker() {
    const pointer = this.input.activePointer
    const over = !this.hoveredPlayerId && this.input.isOver && !pointer.wasTouch ? this.spotAt(pointer) : null
    this.markSpot((over ?? this.walkSpot)?.mark ?? null)
  }

  private planWalk(target: OtherPlayer) {
    const path = findPathBeside(this.grid(), this.myPlayer, target)
    if (!path) {
      this.finishWalk()
      store.dispatch(addToast({ type: 'info', message: 'There is no way to walk there' }))
      return
    }
    this.walkTarget!.seenAt = { x: target.x, y: target.y }
    this.myPlayer.startWalk(path, (end) => this.handleWalkEnd(end))
  }

  private handleWalkEnd(end: WalkEnd) {
    const target = this.walkTarget && this.otherPlayerMap.get(this.walkTarget.id)
    if (end === 'blocked' && target && !this.walkTarget!.retried) {
      this.walkTarget!.retried = true
      this.planWalk(target)
      return
    }
    if (end === 'arrived' && target) this.myPlayer.facePoint(target)
    this.finishWalk()
  }

  private finishWalk() {
    this.walkTarget = null
    store.dispatch(setWalkingToId(null))
  }

  private updateWalkTarget() {
    if (!this.walkTarget) return
    const target = this.otherPlayerMap.get(this.walkTarget.id)
    if (!target) {
      this.myPlayer.cancelWalk()
    } else if (Phaser.Math.Distance.BetweenPoints(this.walkTarget.seenAt, target) > REPLAN_DISTANCE) {
      this.planWalk(target)
    }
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
    if (newPlayer.statusNote) otherPlayer.updateOtherPlayer('statusNote', newPlayer.statusNote)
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
  private handlePlayerUpdated(field: string, value: number | string | IStatusNote, id: string) {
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

  private handleItemUsersCleared() {
    for (const item of [...this.computerMap.values(), ...this.whiteboardMap.values()]) {
      for (const userId of [...item.currentUsers]) item.removeCurrentUser(userId)
    }
  }

  private handleChatMessageAdded(playerId: string, content: string) {
    const otherPlayer = this.otherPlayerMap.get(playerId)
    otherPlayer?.updateDialogBubble(content)
  }

  // Moves in (1) or out (-1) by one level.
  zoomBy(step: 1 | -1) {
    const next = ZOOM_LEVELS[ZOOM_LEVELS.indexOf(store.getState().user.officeZoom) + step]
    if (!next) return
    store.dispatch(setOfficeZoom(next))
    saveZoom(next)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.cameras.main.setZoom(next)
    else this.cameras.main.zoomTo(next, 180, 'Sine.easeOut', true)
  }

  private scrollZoom(delta: number) {
    const { wheel } = this
    const now = Date.now()
    if (now - wheel.at < WHEEL_PAUSE_MS) return
    // Turning the other way starts over.
    wheel.sum = wheel.sum * delta < 0 ? delta : wheel.sum + delta
    if (Math.abs(wheel.sum) < WHEEL_STEP) return
    this.zoomBy(wheel.sum < 0 ? 1 : -1)
    wheel.sum = 0
    wheel.at = now
  }

  private updateView() {
    const { pointer1, pointer2 } = this.input
    if (pointer1.isDown && pointer2.isDown) {
      const apart = Phaser.Math.Distance.BetweenPoints(pointer1, pointer2)
      this.pinchFrom ??= apart
      if (apart > this.pinchFrom * PINCH_STEP || apart < this.pinchFrom / PINCH_STEP) {
        this.zoomBy(apart > this.pinchFrom ? 1 : -1)
        this.pinchFrom = apart
      }
      this.clicking = false
    } else {
      this.pinchFrom = null
    }

    const camera = this.cameras.main
    const { zoom, displayWidth: w, displayHeight: h } = camera
    if (zoom === this.view.zoom && w === this.view.w && h === this.view.h) return
    if (zoom !== this.view.zoom) this.events.emit(ZOOM_CHANGED)
    this.view = { zoom, w, h }
    // The view stops near the walls. An office smaller than the screen sits in the middle.
    const boundsW = Math.max(w, this.mapSize.w + (EDGE_ROOM * 2) / zoom)
    const tall = this.mapSize.h + (window.matchMedia(UPRIGHT).matches ? PHONE_BAR / zoom : 0)
    const boundsH = Math.max(h, tall + (EDGE_ROOM * 2) / zoom)
    camera.setBounds((this.mapSize.w - boundsW) / 2, (tall - boundsH) / 2, boundsW, boundsH)
  }

  update(t: number, dt: number) {
    if (this.myPlayer && this.network) {
      this.updateView()
      this.playerSelector.update(this.myPlayer, this.cursors)
      this.updateWalkTarget()
      this.myPlayer.update(this.playerSelector, this.cursors, this.keyE, this.keyR, this.network)
      this.updateZoneDetection()
      this.updateHoverDetection()
      this.updateMarker()
      this.updateDesks()
      this.updateKeyHints()
      this.updateNearbyPlayer()
      // A call starts within range and stays up until someone presses Cut call.
      for (const player of this.otherPlayerMap.values()) {
        player.updateCall(
          this.myPlayer,
          this.network.webRTC,
          NEARBY_RANGE,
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

  private playerAtPointer(pointer: Phaser.Input.Pointer): OtherPlayer | null {
    for (const player of this.otherPlayerMap.values()) {
      if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, player.x, player.y) < POINTER_RANGE) return player
    }
    return null
  }

  private updateHoverDetection() {
    const pointer = this.input.activePointer
    const found = this.playerAtPointer(pointer)
    const newId = found?.playerId ?? null
    if (newId !== this.hoveredPlayerId) {
      this.hoveredPlayerId = newId
      this.input.setDefaultCursor(newId ? 'pointer' : 'default')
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
    const zone = getZoneAt(this.zones, this.myPlayer.x, this.myPlayer.y)
    const newId = zone?.id ?? null
    const oldId = this.currentZone?.id ?? null
    if (newId !== oldId) {
      if (this.currentZone) this.network.leaveZone()
      if (zone) this.network.enterZone(zone)
      this.currentZone = zone
    }
  }
}
