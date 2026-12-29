import Phaser from 'phaser'
import Network from '../services/Network'
import { BackgroundMode } from '../../../types/BackgroundMode'
import store from '../stores'
import { setRoomJoined } from '../stores/RoomStore'
import { MAP_TEMPLATES } from '../maps/templates'
import {
  buildPalette,
  buildTiledMap,
  spawnPixels,
  starterLayout,
  type TeamLayout,
  type TiledMap,
} from '../maps/teamLayout'

export default class Bootstrap extends Phaser.Scene {
  private preloadComplete = false
  network!: Network

  constructor() {
    super('bootstrap')
  }

  preload() {
    this.load.atlas(
      'cloud_day',
      'assets/background/cloud_day.png',
      'assets/background/cloud_day.json'
    )
    this.load.image('backdrop_day', 'assets/background/backdrop_day.png')
    this.load.atlas(
      'cloud_night',
      'assets/background/cloud_night.png',
      'assets/background/cloud_night.json'
    )
    this.load.image('backdrop_night', 'assets/background/backdrop_night.png')
    this.load.image('sun_moon', 'assets/background/sun_moon.png')

    for (const t of MAP_TEMPLATES) {
      if (t.file) this.load.tilemapTiledJSON(t.tilemapKey, t.file)
    }
    this.load.spritesheet('tiles_wall', 'assets/map/FloorAndGround.png', {
      frameWidth: 32,
      frameHeight: 32,
    })
    this.load.spritesheet('chairs', 'assets/items/chair.png', {
      frameWidth: 32,
      frameHeight: 64,
    })
    this.load.spritesheet('computers', 'assets/items/computer.png', {
      frameWidth: 96,
      frameHeight: 64,
    })
    this.load.spritesheet('whiteboards', 'assets/items/whiteboard.png', {
      frameWidth: 64,
      frameHeight: 64,
    })
    this.load.spritesheet('vendingmachines', 'assets/items/vendingmachine.png', {
      frameWidth: 48,
      frameHeight: 72,
    })
    this.load.spritesheet('office', 'assets/tileset/Modern_Office_Black_Shadow.png', {
      frameWidth: 32,
      frameHeight: 32,
    })
    this.load.spritesheet('basement', 'assets/tileset/Basement.png', {
      frameWidth: 32,
      frameHeight: 32,
    })
    this.load.spritesheet('generic', 'assets/tileset/Generic.png', {
      frameWidth: 32,
      frameHeight: 32,
    })
    this.load.spritesheet('library', 'assets/tileset/Classroom_and_library.png', {
      frameWidth: 32,
      frameHeight: 32,
    })
    this.load.spritesheet('adam', 'assets/character/adam.png', {
      frameWidth: 32,
      frameHeight: 48,
    })
    this.load.spritesheet('ash', 'assets/character/ash.png', {
      frameWidth: 32,
      frameHeight: 48,
    })
    this.load.spritesheet('lucy', 'assets/character/lucy.png', {
      frameWidth: 32,
      frameHeight: 48,
    })
    this.load.spritesheet('nancy', 'assets/character/nancy.png', {
      frameWidth: 32,
      frameHeight: 48,
    })

    this.load.on('complete', () => {
      this.preloadComplete = true
      this.launchBackground(store.getState().user.backgroundMode)
    })
  }

  init() {
    this.network = new Network()
  }

  private launchBackground(backgroundMode: BackgroundMode) {
    this.scene.launch('background', { backgroundMode })
  }

  launchGame() {
    if (!this.preloadComplete) return
    this.network.webRTC?.checkPreviousPermission()
    if (this.network.roomMapId === 'team') {
      this.launchTeamGame()
      return
    }
    this.scene.launch('game', {
      network: this.network,
      mapId: this.network.roomMapId,
    })

    // update Redux state
    store.dispatch(setRoomJoined(true))
  }

  // A team space is built from the team's saved layout, then loaded like any other map.
  private async launchTeamGame() {
    const base = this.cache.tilemap.get('tilemap').data as TiledMap
    const teamId = this.network.roomTeamId
    let layout: TeamLayout | null = null
    try {
      if (teamId) layout = await this.network.getTeamLayout(teamId)
    } catch {
      // A team with no readable layout gets the starter room.
    }
    const chosen = layout ?? starterLayout(buildPalette(base))
    if (this.cache.tilemap.exists('tilemap_team')) this.cache.tilemap.remove('tilemap_team')
    this.cache.tilemap.add('tilemap_team', { data: buildTiledMap(base, chosen), format: Phaser.Tilemaps.Formats.TILED_JSON })
    this.scene.launch('game', {
      network: this.network,
      mapId: 'team',
      spawn: spawnPixels(chosen),
    })
    store.dispatch(setRoomJoined(true))
  }

  changeBackgroundMode(backgroundMode: BackgroundMode) {
    this.scene.stop('background')
    this.launchBackground(backgroundMode)
  }
}
