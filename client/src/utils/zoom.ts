import Phaser from 'phaser'

// How far in or out the office can be seen. At 1, the art is drawn at its own size.
export const ZOOM_LEVELS = [0.5, 0.75, 1, 1.5, 2]
const DEFAULT_ZOOM = 1
const ZOOM_KEY = 'workverse-office-zoom'

export function savedZoom(): number {
  const saved = Number(localStorage.getItem(ZOOM_KEY))
  return ZOOM_LEVELS.includes(saved) ? saved : DEFAULT_ZOOM
}

export function saveZoom(zoom: number) {
  localStorage.setItem(ZOOM_KEY, String(zoom))
}

// The scene emits this with every change of the camera's zoom.
export const ZOOM_CHANGED = 'zoom-changed'

// Names and hints stay the same size on screen, so they can be read however far out you are.
export function keepScreenSize(label: Phaser.GameObjects.Container | Phaser.GameObjects.Text) {
  const { cameras, events } = label.scene
  const fit = () => label.setScale(1 / cameras.main.zoom)
  fit()
  events.on(ZOOM_CHANGED, fit)
  label.once(Phaser.GameObjects.Events.DESTROY, () => events.off(ZOOM_CHANGED, fit))
}
