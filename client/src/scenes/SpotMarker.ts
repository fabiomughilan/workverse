import Phaser from 'phaser'
import { Point } from '../utils/pathfinding'

const SIZE = 32
const ARM = 8
const ROUND = 3
const FADE_MS = 140
const START = 0xe8f5e9

// A light or dark shade of what is under the square, whichever stands out from it.
function shadeFor(ground: Phaser.Display.Color): number {
  const light = 0.299 * ground.red + 0.587 * ground.green + 0.114 * ground.blue
  // A grey floor stays grey. Any other colour gets stronger.
  const saturation = ground.s < 0.04 ? 0 : Math.min(ground.s * 1.2, 0.75)
  const shade = light < 165 ? Phaser.Display.Color.HSVToRGB(ground.h, saturation * 0.35, 1) : Phaser.Display.Color.HSVToRGB(ground.h, saturation && Math.max(saturation, 0.4), 0.3)
  return (shade as Phaser.Types.Display.ColorObject).color!
}

// The corners of a square on the floor that show where a click walks to.
export function addSpotMarker(scene: Phaser.Scene) {
  const corners = scene.add.graphics().setDepth(4000).setVisible(false)
  let at: Point | null = null
  let shown = START
  let fade: Phaser.Tweens.Tween | undefined

  const draw = (colour: number) => {
    shown = colour
    const dark = Phaser.Display.Color.IntegerToColor(colour).v < 0.6
    corners.clear()
    // A soft edge first, so the corners also stand out where the floor has a pattern.
    for (const [width, line, alpha] of [[5, dark ? 0xffffff : 0x000000, 0.28], [3, colour, 1]] as const) {
      corners.lineStyle(width, line, alpha)
      const far = SIZE / 2 - 2
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          corners.beginPath()
          corners.moveTo(sx * far, sy * (far - ARM))
          corners.lineTo(sx * far, sy * (far - ROUND))
          corners.lineTo(sx * (far - ROUND), sy * far)
          corners.lineTo(sx * (far - ARM), sy * far)
          corners.strokePath()
        }
      }
    }
  }

  const fadeTo = (colour: number) => {
    fade?.stop()
    const from = Phaser.Display.Color.IntegerToColor(shown)
    const to = Phaser.Display.Color.IntegerToColor(colour)
    fade = scene.tweens.addCounter({
      from: 0,
      to: 100,
      duration: FADE_MS,
      onUpdate: (t) => {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, t.getValue() ?? 100)
        draw(Phaser.Display.Color.GetColor(c.r, c.g, c.b))
      },
    })
  }

  // The average colour inside the corners, read from the picture that was just drawn.
  const readGround = () => {
    const gl = (scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl
    if (!at || !gl) return
    const { worldView, zoom } = scene.cameras.main
    const side = Math.round((SIZE - 2 * ARM) * zoom)
    const x = Math.round((at.x - worldView.x) * zoom - side / 2)
    const y = Math.round((at.y - worldView.y) * zoom - side / 2)
    const pixels = new Uint8Array(side * side * 4)
    gl.readPixels(x, gl.drawingBufferHeight - y - side, side, side, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    const sum = [0, 0, 0]
    let count = 0
    for (let i = 0; i < pixels.length; i += 4) {
      // Nothing is drawn past the edge of the screen.
      if (!pixels[i + 3]) continue
      for (let c = 0; c < 3; c++) sum[c] += pixels[i + c]
      count++
    }
    if (count) fadeTo(shadeFor(new Phaser.Display.Color(sum[0] / count, sum[1] / count, sum[2] / count)))
  }

  draw(START)
  return (to: Point | null) => {
    if (to?.x === at?.x && to?.y === at?.y) return
    at = to
    corners.setVisible(!!to)
    if (!to) return
    corners.setPosition(to.x, to.y)
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, readGround)
  }
}
