import * as Living from './kit/index.js'
import {
  BUILDING, LAMPS, MIDDLE, PIECES, Painter, Person, landsAt, loadWorld, route, setFloor,
  type PersonId, type Shot, type World,
} from './office'

// Everything that moves on the landing page. The kit in ./kit runs one clock and tells each part
// how far the visitor has scrolled; the parts below turn that into light, walking and camera moves.

const { clamp, mix, range, smooth, spring, pull } = Living.tools
const TOP = BUILDING.y
const INVITES = [
  ['Invoice logo: quick sync', 'Thu 16:30 – 17:00', 'Moved twice'],
  ['Re: Re: quick sync', 'Fri 09:00 – 09:30', '6 people, 2 can come'],
  ['Pre-call for the call', 'Wed 11:00 – 11:15', 'No room'],
  ['Got five minutes?', 'Thu 13:00 – 13:30', 'It is thirty'],
  ['Logo alignment', 'Mon 10:00 – 11:00', 'Agenda to follow'],
  ['Catch-up (new link)', 'Tue 15:00 – 15:30', 'The old link is dead'],
  ['Sync about the sync', 'Thu 16:00 – 16:30', 'Clashes with sync'],
  ['Quick one!', 'Fri 17:30 – 18:00', 'Optional, not really'],
]
const STRIPES = ['#3f51d6', '#e0483e', '#0f8f6f', '#d98a00', '#8a3fc4', '#2378c9']

// One calendar invite, painted once and shared by every card that shows it.
function drawInvite(ctx: CanvasRenderingContext2D, w: number, h: number, i: number) {
  const [title, when, note] = INVITES[i]
  const u = w / 420
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = STRIPES[i % STRIPES.length]
  ctx.fillRect(0, 0, 16 * u, h)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#141b3a'
  ctx.font = `700 ${34 * u}px "Geist Variable", sans-serif`
  ctx.fillText(title, 42 * u, 66 * u, w - 60 * u)
  ctx.font = `500 ${27 * u}px "Geist Variable", sans-serif`
  ctx.fillStyle = '#4a5377'
  ctx.fillText(when, 42 * u, 110 * u)
  ctx.fillText(note, 42 * u, 150 * u)
  ctx.font = `600 ${25 * u}px "Geist Variable", sans-serif`
  let x = 42 * u
  for (const word of ['Yes', 'No', 'Maybe']) {
    const bw = ctx.measureText(word).width + 40 * u
    ctx.fillStyle = '#eceffc'
    ctx.beginPath()
    ctx.roundRect(x, h - 84 * u, bw, 54 * u, 10 * u)
    ctx.fill()
    ctx.fillStyle = '#2f3da8'
    ctx.fillText(word, x + 20 * u, h - 49 * u)
    x += bw + 12 * u
  }
}

// Sharp sizes for the art: it is drawn in blocks of two pixels, so half steps stay crisp.
const wideScale = (W: number, phone: boolean) => (phone ? 1.25 : Math.max(1.5, Math.round((W / 960) * 2) / 2))

// A camera that puts the building's top edge at a share of the screen's height.
const frame = (W: number, H: number, phone: boolean, top: number, x = MIDDLE) => {
  const k = wideScale(W, phone)
  return { x, y: TOP + (H * (0.5 - top)) / k, k }
}
// How far down the first screen's words reach, so the office can start below them. Measured only
// when their size changes, because measuring on every frame would slow the page down.
const wordsEnd = () => {
  let end = 0
  let watching = false
  return (el: HTMLElement) => {
    const words = el.parentElement?.querySelector<HTMLElement>('.hero-words')
    if (!watching && words) {
      watching = true
      const measure = () => { end = words.offsetTop + words.offsetHeight }
      measure()
      new ResizeObserver(measure).observe(words)
    }
    return end
  }
}
const introFrame = (W: number, H: number, phone: boolean) => frame(W, H, phone, phone ? 0.46 : 0.4)
// Moves a shot until the whole front of the building shows, so a scene never scrolls away with its edge cut off.
const showAll = <T extends { y: number; k: number }>(cam: T, H: number, t: number): T => ({ ...cam, y: mix(cam.y, TOP + BUILDING.h + 42 - H / 2 / cam.k, t) })

// Invites pile up above and below the headline, never over it. More arrive as you scroll.
Living.formation('pile', (i: number, c: any) => {
  const r = c.r
  const side = i % 2 ? 1 : -1
  const gap = c.W < 760 ? 0.17 : 0.2
  const x = (r[0] - 0.5) * c.W * 1.04
  const y = side * c.H * (gap + 0.05 + Math.pow(r[1], 0.8) * 0.3)
  const here = c.p > (i / c.n) * 0.86 - 0.05
  // Waiting outside the screen, then dropped on the pile.
  if (!here) return [x * 1.2, side * c.H * 0.95, 260, r[2] - 0.5, 0.4, (r[3] - 0.5) * 2, c.size, c.size * c.ratio, 0, 0.2]
  const w = c.size * (0.82 + r[2] * 0.45)
  const shiver = c.p * 0.05 * Math.sin(c.t * (7 + r[3] * 5) + i)
  return [x, y + Math.sin(c.t * 0.8 + i) * 4, i * 1.4 - 40, 0.05, (r[1] - 0.5) * 0.24, (r[3] - 0.5) * 0.62 + shiver, w, w * c.ratio, 1, 0.05]
})

// The invites fly to their places, lie flat, and each turns into its piece of the office.
Living.formation('floor', (i: number, c: any) => {
  if (i >= PIECES.cols * PIECES.rows) return [0, 0, -300, 0, 0, 0, 10, 8, 0, 0]
  const cam = introFrame(c.W, c.H, c.W < 760)
  const w = (BUILDING.w / PIECES.cols) * cam.k
  const h = (BUILDING.h / PIECES.rows) * cam.k
  const x = (BUILDING.x + ((i % PIECES.cols) + 0.5) * (BUILDING.w / PIECES.cols) - cam.x) * cam.k
  const y = -(BUILDING.y + (Math.floor(i / PIECES.cols) + 0.5) * (BUILDING.h / PIECES.rows) - cam.y) * cam.k
  const land = landsAt(i)
  if (c.p > land + 0.05) return [x, y, 0, 0, 0, 0, w, h, 0, 0]
  if (c.p > land - 0.11) return [x, y, 0, 0, 0, 0, w, h, 1, 0]
  // Waiting above its place, turning slowly.
  const r = c.r
  return [x * 1.12, y * 0.7 + c.H * 0.1 + Math.sin(c.t * 0.9 + i) * 10, 120 + r[2] * 160, Math.sin(c.t * 0.7 + i) * 0.5, Math.cos(c.t * 0.6 + i * 2) * 0.5, (r[3] - 0.5) * 0.7, w * 0.8, h * 0.8, 1, 0.1]
})

interface View {
  P: any
  el: HTMLElement
  w: World
  cast: Partial<Record<PersonId, Person>>
  W: number
  H: number
  time: number
  dt: number
  p: number
}
type Director = (v: View) => Omit<Shot, 'people'>

const all = (power: number) => Object.fromEntries(LAMPS.map((l) => [l.id, power]))
const DAY = { night: 0, dusk: 0, lamps: {} as Record<string, number> }

// Lucy works, fetches a coffee, and comes back. Somebody in the office is always up to something.
function lucysMorning(v: View) {
  const { lucy } = v.cast
  if (!lucy || v.P.calm) return
  const t = v.time % 34
  lucy.go(t < 11 || t > 24 ? v.w.spots.lucy : v.w.spots.coffee)
}

const SCENES: Record<string, { cast: Partial<Record<PersonId, string>>; direct: () => Director }> = {
  // Before sunrise. Scroll, and it gets light and people arrive.
  hero: {
    cast: { lucy: 'lucy', nancy: 'away', adam: 'awayLeft', ash: 'awayRight' },
    direct: () => {
      const end = wordsEnd()
      return (v) => {
        const { P, w, cast, p } = v
        const now = P.calm
        lucysMorning(v)
        cast.nancy!.go(p > 0.2 ? w.spots.nancy : w.spots.away, now)
        cast.adam!.go(p > 0.36 ? w.spots.adam : w.spots.awayLeft, now)
        cast.ash!.go(p > 0.5 ? w.spots.kitchen : w.spots.awayRight, now)
        const lit = (who: PersonId) => (cast[who]!.seat ? 1 : 0)
        cast.lucy!.tag = 1 - smooth(range(p, 0.3, 0.5))
        const top = Math.max(P.phone ? 0.56 : 0.47, (end(v.el) + 26) / v.H)
        const cam = P.phone ? frame(v.W, v.H, true, top, BUILDING.x + 430) : frame(v.W, v.H, false, top)
        return {
          ...showAll(cam, v.H, smooth(range(p, 0.3, 0.92))),
          night: 1 - smooth(range(p, 0.12, 0.8)), dusk: 0.8 * smooth(range(p, 0.2, 0.45)) * (1 - smooth(range(p, 0.5, 0.9))),
          lamps: { lucy: 1, lounge: 0.9, path: 0.9, nancy: lit('nancy'), adam: lit('adam') },
        }
      }
    },
  },
  // The invites become the office.
  intro: {
    cast: { lucy: 'lucy', nancy: 'nancy', adam: 'adam', ash: 'door' },
    direct: () => (v) => {
      v.cast.ash!.go(v.p > 0.84 ? v.w.spots.sofa : v.w.spots.door, v.P.calm)
      const cam = introFrame(v.W, v.H, v.P.phone)
      const done = v.P.calm || v.p >= 0.88
      return { ...showAll(cam, v.H, v.P.calm ? 0 : smooth(range(v.p, 0.9, 1))), ...DAY, laid: done ? 1 : v.p }
    },
  },
  day: {
    cast: { lucy: 'lucy', nancy: 'besideNancy', adam: 'adam', ash: 'meetLeft' },
    direct: () => {
      const x = spring()
      const y = spring()
      const k = spring()
      const sofa = spring()
      let ready = false
      return (v) => {
        const { P, w, cast, p } = v
        const now = P.calm
        const step = Math.min(3, Math.floor(p * 4))
        const s = w.spots
        cast.adam!.status = step === 1 ? 'dnd' : 'free'
        cast.ash!.status = step === 0 ? 'meeting' : 'free'
        cast.nancy!.status = step === 0 ? 'busy' : 'free'
        cast.ash!.go(step === 0 ? s.meetLeft : s.kitchen, now)
        cast.nancy!.go(step === 2 ? s.besideLucy : s.nancy, now)
        for (const q of Object.values(cast)) {
          const show = step === 0 || (step === 1 && q.id === 'adam') || (step === 2 && (q.id === 'lucy' || q.id === 'nancy'))
          q.tag = now ? +show : mix(q.tag, +show, clamp(v.dt * 6))
        }
        // What each step looks at, and how close.
        const small = P.phone
        const wide = Math.max(0.5, (v.W * (small ? 0.94 : 0.86)) / BUILDING.w)
        const [tx, ty, tk] = [
          [MIDDLE - (small ? 0 : (v.W * 0.05) / wide), TOP + (small ? 200 : 250), wide],
          [s.adam.x, s.adam.y - 20, small ? 1.75 : 2.5],
          [s.lucy.x + 40, s.lucy.y - 10, small ? 1.75 : 2.5],
          [BUILDING.x + 800, TOP + 220, small ? 1.25 : 2],
        ][step]
        if (!ready || now) {
          x.x = tx
          y.x = ty
          k.x = tk
          ready = true
        } else {
          pull(x, tx, 26, 1, v.dt)
          pull(y, ty, 26, 1, v.dt)
          pull(k, tk, 26, 1, v.dt)
        }
        const moved = step === 3 && p > 0.86 ? 1 : 0
        if (now) sofa.x = moved
        else pull(sofa, moved, 30, 0.9, v.dt)
        const dusk = smooth(range(p, 0.55, 0.85))
        return { x: x.x, y: y.x, k: k.x, night: 0.55 * smooth(range(p, 0.84, 1)), dusk, lamps: all(smooth(range(p, 0.7, 0.9))), sofa: clamp(sofa.x) }
      }
    },
  },
  // Morning again. Everyone is in, and one chair is free.
  close: {
    cast: { lucy: 'lucy', nancy: 'path', adam: 'away', ash: 'awayRight' },
    direct: () => (v) => {
      const { P, w, cast, p } = v
      const now = P.calm
      lucysMorning(v)
      cast.nancy!.go(p > 0.05 ? w.spots.nancy : w.spots.path, now)
      cast.adam!.go(p > 0.1 ? w.spots.adam : w.spots.away, now)
      cast.ash!.go(p > 0.2 ? w.spots.kitchen : w.spots.awayRight, now)
      // Further back than at the start: the whole place, trees and all.
      const k = P.phone ? 1 : Math.max(1, Math.floor(((v.H * 0.56) / BUILDING.h) * 2) / 2)
      const cam = { x: P.phone ? BUILDING.x + 430 : MIDDLE, y: TOP + (v.H * (P.phone ? 0.04 : 0.09)) / k, k }
      const night = now ? 0 : 0.75 * (1 - smooth(range(p, 0, 0.55)))
      return { ...cam, night, dusk: 0, lamps: all(1), sofa: 1, free: now ? 1 : smooth(range(p, 0.6, 0.85)) }
    },
  },
}

// People close to the pointer show their name and wave.
function greet(v: View, shot: Omit<Shot, 'people'>, keepTags: boolean) {
  const r = v.P.rect(v.el)
  const px = (v.P.pointer.x - r.left - v.W / 2) / shot.k + shot.x
  const py = (v.P.pointer.y - r.top - v.H / 2) / shot.k + shot.y
  for (const q of Object.values(v.cast)) {
    const near = v.P.pointer.seen && Math.hypot(q.x - px, q.y - 6 - py) < 34 && q.id !== 'you' ? 1 : 0
    const s = clamp(v.dt * 9)
    q.wave = mix(q.wave, near && q.status !== 'dnd' ? 1 : 0, s)
    if (!keepTags) q.tag = mix(q.tag, near, s)
  }
}

// A graphics card stops for a moment the first time it meets a new kind of light. One hidden
// frame with every kind in it, before anything is shown, keeps the first scroll smooth.
let warmed = false
const EVERY_LIGHT = { x: MIDDLE, y: TOP + 200, k: 1.4, night: 0.5, dusk: 0.5, lamps: all(1), free: 1 }

Living.part('office', (P: any, el: HTMLElement) => {
  const name = el.dataset.office!
  const scene = SCENES[name]
  if (!scene) return null
  const canvas = el.querySelector('canvas')!
  const direct = scene.direct()
  let painter: Painter | null = null
  let cast: Partial<Record<PersonId, Person>> = {}
  loadWorld().then((w) => {
    cast = Object.fromEntries(Object.entries(scene.cast).map(([id, spot]) => [id, new Person(id as PersonId, w, w.spots[spot])]))
    painter = new Painter(canvas, w)
  }).catch((error) => console.error('The office could not be drawn.', error))
  return {
    el,
    name: 'office',
    step(time: number, dt: number) {
      if (!painter || !P.near(el, 0.1)) return
      const beat = P.beatOf(el)
      if (beat && !beat.on) return
      const v: View = { P, el, w: painter.w, cast, W: el.clientWidth, H: el.clientHeight, time, dt, p: P.progress(el) }
      const shot = direct(v)
      const people = Object.values(cast)
      people.forEach((q) => q.step(dt))
      greet(v, shot, name === 'day')
      if (!warmed) {
        warmed = true
        painter.draw({ ...EVERY_LIGHT, people }, time, v.W, v.H, 1)
        return
      }
      el.classList.add('is-drawn')
      painter.draw({ ...shot, people }, time, v.W, v.H, Math.min(2, window.devicePixelRatio || 1) * (P.quality < 0.8 ? 0.75 : 1))
    },
  }
})

// ─── Ask Nancy ───────────────────────────────────────────────────────────────

// The same range as in the product: two tiles.
const NEARBY = 64
const KEYS: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
}
type Stage = 'start' | 'walking' | 'near' | 'calling' | 'answered'

Living.part('ask', (P: any, el: HTMLElement) => {
  const field = el.querySelector<HTMLElement>('[data-field]')!
  const canvas = field.querySelector('canvas')!
  const action = el.querySelector<HTMLButtonElement>('[data-action]')!
  const line = el.querySelector<HTMLElement>('[data-line]')!
  const call = el.querySelector<HTMLElement>('[data-call]')!
  const held = new Set<string>()
  const x = spring()
  const y = spring()
  let ready = false
  let painter: Painter | null = null
  let you: Person
  let cast: Partial<Record<PersonId, Person>> = {}
  let stage: Stage = 'start'
  let since = 0
  let began = 0
  let clock = 0
  let shot: Omit<Shot, 'people'> = { x: MIDDLE, y: TOP + 240, k: 1.5, ...DAY }

  const show = (next: Stage) => {
    if (stage === next) return
    stage = next
    since = clock
    el.dataset.stage = next
    call.hidden = next !== 'calling' && next !== 'answered'
    const seconds = Math.max(1, Math.round(clock - began))
    const words: Record<Stage, [string, string]> = {
      start: ['Click or tap the floor to walk. Get close, then call.', 'Walk over to Nancy'],
      walking: ['Nancy is at the desk on the right.', 'Walk over to Nancy'],
      near: ['Nancy is nearby.', 'Call Nancy'],
      calling: ['Calling Nancy…', 'Calling…'],
      answered: [`Asked and answered in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}. Thursday is free again.`, 'Ask again'],
    }
    ;[line.textContent, action.textContent] = words[next]
    action.disabled = next === 'calling'
  }
  const setOff = () => {
    if (stage === 'answered' || stage === 'calling') return false
    if (stage === 'start') began = clock
    return true
  }
  const walkTo = (px: number, py: number) => {
    if (!painter || !setOff()) return
    const path = route(painter.w, you, { x: px, y: py })
    const end = path[path.length - 1]
    if (!end) return
    you.go({ ...end, face: you.dir }, P.calm)
    show('walking')
  }

  loadWorld().then((w) => {
    you = new Person('you', w, w.spots.door)
    you.tag = 1
    cast = {
      you, lucy: new Person('lucy', w, w.spots.lucy), nancy: new Person('nancy', w, w.spots.nancy), adam: new Person('adam', w, w.spots.adam),
    }
    cast.nancy!.tag = 1
    cast.adam!.status = 'dnd'
    painter = new Painter(canvas, w)
    field.classList.add('is-drawn')
  }).catch((error) => console.error('The office could not be drawn.', error))

  P.on(action, 'click', () => {
    if (!painter) return
    const { spots } = painter.w
    if (stage === 'answered') {
      cast.nancy!.go(spots.nancy, true)
      you.go(spots.door, true)
      show('start')
    } else if (stage === 'near') show('calling')
    else if (setOff()) {
      you.go(spots.besideNancy, P.calm)
      show('walking')
    }
  })
  P.on(field, 'click', (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect()
    walkTo((e.clientX - r.left - r.width / 2) / shot.k + shot.x, (e.clientY - r.top - r.height / 2) / shot.k + shot.y - 18)
  })
  // Keys only walk while the office has the focus, so the page still scrolls as usual.
  P.on(field, 'keydown', (e: KeyboardEvent) => {
    const key = e.key.toLowerCase()
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (key === 't' && stage === 'near') show('calling')
    if (!KEYS[key]) return
    e.preventDefault()
    if (setOff()) held.add(key)
  })
  P.on(field, 'keyup', (e: KeyboardEvent) => held.delete(e.key.toLowerCase()))
  P.on(field, 'blur', () => held.clear())

  return {
    el,
    name: 'ask',
    step(time: number, dt: number) {
      clock = time
      if (!painter || !P.near(field, 0.1)) return
      const nancy = cast.nancy!
      let dx = 0
      let dy = 0
      for (const key of held) [dx, dy] = [dx + KEYS[key][0], dy + KEYS[key][1]]
      if (stage !== 'answered' && stage !== 'calling') {
        if (dx || dy) {
          you.nudge(Math.sign(dx), Math.sign(dy), dt)
          show('walking')
        } else if (you.moving && !held.size && stage === 'walking') {
          // Standing still again after the keys are let go.
          if (you.isIdle) you.nudge(0, 0, dt)
        }
        const near = Math.hypot(you.x - nancy.x, you.y - nancy.y) < NEARBY
        if (near && !dx && !dy && you.there) show('near')
        else if (!near && stage === 'near') show('walking')
      }
      if (stage === 'calling' && time - since > (P.calm ? 0.3 : 1.3)) {
        // She turns round.
        nancy.put({ x: nancy.x - 4, y: nancy.y + 26, face: 'left' })
        you.dir = you.x < nancy.x ? 'right' : 'left'
        show('answered')
      }
      Object.values(cast).forEach((q) => q.step(dt))

      const W = field.clientWidth
      const H = field.clientHeight
      const k = P.phone ? 1.5 : wideScale(W, false)
      // On a wide screen the whole building fits. On a phone the camera keeps you and Nancy in view.
      const tx = P.phone ? (you.x + cast.nancy!.x) / 2 : MIDDLE
      const ty = P.phone ? (you.y + cast.nancy!.y) / 2 : TOP + H / k / 2 - 34
      if (!ready || P.calm) {
        x.x = tx
        y.x = ty
        ready = true
      } else {
        pull(x, tx, 30, 1, dt)
        pull(y, ty, 30, 1, dt)
      }
      shot = { x: x.x, y: y.x, k, ...DAY }
      const v: View = { P, el: field, w: painter.w, cast, W, H, time, dt, p: 0 }
      greet(v, shot, true)
      painter.draw({ ...shot, people: Object.values(cast) }, time, W, H, Math.min(2, window.devicePixelRatio || 1) * (P.quality < 0.8 ? 0.75 : 1))
    },
  }
})

// Picking a floor lays it in the kitchen, here and in the last scene.
Living.part('floors', (P: any, el: HTMLElement) => {
  const buttons = P.all('button', el) as HTMLButtonElement[]
  buttons.forEach((b) => P.on(b, 'click', async () => {
    buttons.forEach((q) => q.setAttribute('aria-pressed', String(q === b)))
    setFloor(await loadWorld(), b.dataset.floor!)
  }))
  return null
})

export function mountPage(root: HTMLElement) {
  const page = Living.mount(root, { faces: { count: INVITES.length, draw: drawInvite } })
  return () => page.destroy()
}
