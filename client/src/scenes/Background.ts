import Phaser from 'phaser'
import { BackgroundMode } from '../../../types/BackgroundMode'

// Flat backdrop behind the office and the sign-in screens. Colours follow the
// QuiverAI tokens in src/theme/quiver.ts (muted surface for day, near-black for night).
const DAY_BACKDROP = '#f2f2f2'
const NIGHT_BACKDROP = '#171717'

export default class Background extends Phaser.Scene {
  constructor() {
    super('background')
  }

  create(data: { backgroundMode: BackgroundMode }) {
    const colour = data.backgroundMode === BackgroundMode.DAY ? DAY_BACKDROP : NIGHT_BACKDROP
    this.cameras.main.setBackgroundColor(colour)
  }
}
