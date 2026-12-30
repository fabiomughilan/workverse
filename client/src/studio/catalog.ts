import frames from './frames.json'
import type { ChairDir } from '../maps/teamLayout'

// Everything the Office Studio can put in an office. Pictures are named pieces of studio.png,
// which tools/build_studio_art.py makes. The saved layout keeps the ids below, so do not rename them.

export const FRAMES = frames as unknown as Record<string, [number, number, number, number]>
export const STUDIO_ATLAS = 'assets/studio/studio.png'

export type Category = 'desks' | 'seats' | 'tables' | 'storage' | 'tech' | 'plants' | 'nature' | 'decor' | 'walls' | 'rugs'

// floor: stands on the floor. wall: hangs on a wall. flat: lies on the floor. top: stands on a table.
export type Layer = 'floor' | 'wall' | 'flat' | 'top'

export interface Part {
  frame: string
  dx: number
  dy: number
  // What the game makes of this picture. Without it, the picture is only decoration.
  as?: 'seat' | 'computer' | 'whiteboard' | 'vending'
  // The way a seat faces, when it is not the way the whole object faces.
  dir?: ChairDir
}

export interface Style {
  id: string
  name: string
  color: string
}

export interface Kind {
  id: string
  name: string
  category: Category
  layer: Layer
  styles?: Style[]
  dirs?: ChairDir[]
  parts: (style: string, dir: ChairDir) => Part[]
  // The part that blocks the way, measured up from the bottom middle, or from `up` pixels above it.
  // Seats bring their own.
  base?: { w: number; h: number; up?: number }
  search?: string
}

const COLORS: Record<string, [string, string]> = {
  oak: ['Oak', '#d3bd98'], white: ['White', '#e4dcec'], grey: ['Grey', '#76767a'], light: ['Light oak', '#dfcca2'], check: ['Beige', '#cfae88'],
  orange: ['Orange', '#cf8850'], red: ['Red', '#c9434f'], blue: ['Blue', '#3f83d1'], teal: ['Teal', '#4bb3ab'], green: ['Green', '#58a765'],
  yellow: ['Yellow', '#e2b566'], dark: ['Dark', '#5b4334'], birch: ['Birch', '#d2bd9b'], tan: ['Tan', '#c8ae8c'], brown: ['Brown', '#8c6353'],
  slate: ['Slate', '#9aa0bb'], coral: ['Coral', '#d97b69'], caramel: ['Caramel', '#bd8450'], sky: ['Sky', '#b9d6ea'], lilac: ['Lilac', '#a9a4cc'],
  crimson: ['Crimson', '#9c2346'], navy: ['Navy', '#1d4fbb'], purple: ['Purple', '#8a4398'], olive: ['Olive', '#7d8461'], leaf: ['Leaf', '#a9a07c'], straw: ['Straw', '#a99b68'],
  pink: ['Pink', '#c56ec4'], wood: ['Wood', '#a6704c'], gold: ['Gold', '#e8a33a'], silver: ['Silver', '#9aa2ad'], lime: ['Lime', '#76c862'], rose: ['Rose', '#ee7896'],
}
const styles = (...ids: string[]): Style[] => ids.map((id) => ({ id, name: COLORS[id][0], color: COLORS[id][1] }))

const size = (frame: string) => ({ w: FRAMES[frame][2], h: FRAMES[frame][3] })

// One picture. `{}` in the name is replaced by the style.
function single(
  id: string,
  name: string,
  category: Category,
  frame: string,
  opts: Partial<Pick<Kind, 'layer' | 'styles' | 'base' | 'search'>> & { tall?: number; as?: Part['as'] } = {}
): Kind {
  const { tall, as, ...rest } = opts
  const first = size(frame.replace('{}', opts.styles?.[0].id ?? ''))
  const layer = opts.layer ?? 'floor'
  return {
    id,
    name,
    category,
    layer,
    // Tables block their whole picture. Tall things block only their foot, so people can stand behind them.
    base: layer === 'floor' ? { w: first.w - 4, h: Math.min(first.h - 8, tall ?? first.h - 8) } : undefined,
    parts: (style) => [{ frame: frame.replace('{}', style), dx: 0, dy: 0, as }],
    ...rest,
  }
}

const ALL_DIRS: ChairDir[] = ['down', 'left', 'up', 'right']

const sofa = (id: string, name: string, seats: number): Kind => ({
  id,
  name,
  category: 'seats',
  layer: 'floor',
  search: 'couch lounge',
  styles: styles('slate', 'grey', 'coral', 'blue', 'teal', 'caramel'),
  dirs: ['down', 'up'],
  parts: (style, dir) =>
    Array.from({ length: seats }, (_, i) => ({
      frame: `sofa-${style}-${dir}-${i === 0 ? 'l' : i === seats - 1 ? 'r' : 'm'}`,
      dx: i * 32,
      dy: 0,
      as: 'seat' as const,
    })),
})

const BLACK: Style = { id: 'dark', name: 'Black', color: '#4e4a5c' }

export const KINDS: Kind[] = [
  // Desks
  single('desk', 'Desk', 'desks', 'desk-{}', { styles: styles('white', 'oak', 'grey', 'light', 'check'), search: 'table work' }),
  { id: 'computer', name: 'Computer', category: 'desks', layer: 'top', search: 'pc screen share monitor',
    styles: [
      { id: '4', name: 'Three screens', color: '#dfe6ee' }, { id: '0', name: 'Two screens', color: '#4b4f63' }, { id: '1', name: 'Laptop and lamp', color: '#8d93a8' },
      { id: '2', name: 'Laptop and files', color: '#d8a07a' }, { id: '3', name: 'Two screens and papers', color: '#c3c6d6' },
    ],
    parts: (style) => [{ frame: `computer-${style}`, dx: 0, dy: 0, as: 'computer' }] },
  single('laptop', 'Laptop', 'desks', 'laptop', { layer: 'top' }),
  single('monitor', 'Monitor', 'desks', 'monitor', { layer: 'top', search: 'screen' }),
  single('desk-lamp', 'Desk lamp', 'desks', 'lamp-desk', { layer: 'top', search: 'light' }),
  single('table-lamp', 'Table lamp', 'desks', 'lamp-{}', { layer: 'top', styles: styles('grey', 'green', 'blue'), search: 'light' }),
  single('phone', 'Phone', 'desks', 'phone-red', { layer: 'top' }),
  single('papers', 'Papers', 'desks', 'papers', { layer: 'top' }),
  single('paper-stack', 'Stack of papers', 'desks', 'papers-stack', { layer: 'top' }),
  single('files', 'Files', 'desks', 'files', { layer: 'top' }),
  // Seats
  { id: 'chair', name: 'Office chair', category: 'seats', layer: 'floor', styles: styles('grey', 'orange', 'red', 'blue', 'teal', 'green'), dirs: ALL_DIRS,
    parts: (style, dir) => [{ frame: `chair-${style}-${dir}`, dx: 0, dy: 0, as: 'seat' }] },
  sofa('sofa', 'Sofa', 3),
  sofa('loveseat', 'Small sofa', 2),
  { id: 'wood-chair', name: 'Wooden chair', category: 'seats', layer: 'floor', dirs: ['down', 'left', 'right'],
    parts: (_, dir) => [{ frame: `woodchair-${dir}`, dx: 0, dy: 0, as: 'seat' }] },
  { id: 'bean-bag', name: 'Bean bag', category: 'seats', layer: 'floor', styles: styles('grey', 'sky', 'red', 'green'), dirs: ['down'],
    parts: (style) => [{ frame: `bean-${style}`, dx: 0, dy: 0, as: 'seat' }] },
  { id: 'stool', name: 'Stool', category: 'seats', layer: 'floor', styles: styles('oak', 'blue', 'red', 'yellow'), dirs: ALL_DIRS, search: 'bar cafe',
    parts: (style) => [{ frame: `stool-${style}`, dx: 0, dy: 0, as: 'seat' }] },
  single('bench', 'Bench', 'seats', 'bench-{}', { styles: styles('light', 'red'), search: 'outdoor garden' }),
  { id: 'armchair', name: 'Armchair', category: 'seats', layer: 'floor', styles: styles('slate', 'coral', 'blue', 'teal', 'green', 'caramel'), dirs: ALL_DIRS, search: 'lounge couch',
    parts: (style, dir) => [{ frame: `armchair-${style}-${dir}`, dx: 0, dy: 0, as: 'seat' }] },
  { id: 'gaming-chair', name: 'Gaming chair', category: 'seats', layer: 'floor', styles: styles('red', 'blue', 'green', 'purple'), dirs: ALL_DIRS, search: 'desk office',
    parts: (style, dir) => [{ frame: `gaming-${style}-${dir}`, dx: 0, dy: 0, as: 'seat' }] },
  { id: 'booth', name: 'Diner booth', category: 'seats', layer: 'floor', styles: styles('red', 'teal', 'blue'), dirs: ['down', 'up'], search: 'cafe kitchen bench',
    parts: (style, dir) => ['l', 'r'].map((end, i) => ({ frame: `booth-${style}-${dir}-${end}`, dx: i * 32, dy: 0, as: 'seat' as const })) },
  { id: 'garden-chair', name: 'Garden chair', category: 'seats', layer: 'floor', styles: styles('oak', 'white', 'teal'), dirs: ['down', 'left', 'right'], search: 'outdoor beach',
    parts: (style, dir) => [{ frame: `gardenchair-${style}-${dir}`, dx: 0, dy: 0, as: 'seat' }] },
  { id: 'picnic-table', name: 'Picnic table', category: 'seats', layer: 'floor', styles: styles('oak', 'brown'), search: 'outdoor garden bench', base: { w: 72, h: 28, up: 24 },
    parts: (style) => {
      const bench = (dy: number, dir: ChairDir): Part[] => ['l', 'r'].map((end, i) => ({ frame: `picnic-bench-${style}-${end}`, dx: 6 + i * 32, dy, as: 'seat', dir }))
      return [...bench(0, 'down'), { frame: `picnic-${style}`, dx: 0, dy: 50 }, ...bench(50, 'up')]
    } },
  // Tables
  single('meeting-table', 'Meeting table', 'tables', 'table-big-{}', { styles: styles('white', 'oak', 'grey', 'light', 'check') }),
  single('dining-table', 'Dining table', 'tables', 'dining-{}', { styles: styles('yellow', 'orange') }),
  single('plank-table', 'Plank table', 'tables', 'plank-{}', { styles: styles('oak', 'birch', 'red', 'dark') }),
  single('round-table', 'Round table', 'tables', 'round-{}', { styles: styles('oak', 'tan', 'red') }),
  single('side-table', 'Side table', 'tables', 'round-small'),
  single('coffee-table', 'Coffee table', 'tables', 'coffee-{}', { styles: styles('oak', 'yellow', 'orange') }),
  single('lounge-table', 'Long coffee table', 'tables', 'lounge-table'),
  single('square-table', 'Square table', 'tables', 'square-{}', { styles: styles('light', 'orange', 'yellow') }),
  single('bar-table', 'Bar table', 'tables', 'bar-red', { search: 'cafe' }),
  // Storage
  single('bookcase', 'Bookcase', 'storage', 'bookcase-{}', { styles: styles('orange', 'birch', 'oak'), tall: 26, search: 'books library shelf' }),
  single('bookcase-wide', 'Wide bookcase', 'storage', 'bookcase-wide-{}', { styles: styles('orange', 'birch', 'oak'), tall: 26, search: 'books library shelf' }),
  single('bookshelf', 'Low bookshelf', 'storage', 'shelf-low-{}', { styles: styles('oak', 'birch', 'orange'), tall: 24, search: 'books' }),
  single('shelf', 'Office shelf', 'storage', 'shelf-full', { tall: 22 }),
  single('shelf-empty', 'Empty shelf', 'storage', 'shelf-empty', { tall: 22 }),
  single('drawers', 'Drawers', 'storage', 'drawers-{}', { styles: styles('yellow', 'orange', 'tan'), tall: 24 }),
  single('sideboard', 'Sideboard', 'storage', 'dresser-{}', { styles: styles('oak', 'grey', 'brown'), tall: 34, search: 'cabinet kitchen' }),
  single('glass-cabinet', 'Glass cabinet', 'storage', 'glass-{}', { styles: styles('oak', 'tan', 'orange') }),
  single('locker', 'Locker', 'storage', 'locker', { tall: 20 }),
  single('boxes', 'Boxes', 'storage', 'boxes'),
  single('filing-cabinet', 'Filing cabinet', 'storage', 'filing-{}', { styles: styles('grey', 'teal', 'oak'), tall: 20, search: 'drawers files' }),
  single('bin', 'Bin', 'storage', 'bin-{}', { styles: styles('grey', 'blue', 'green'), tall: 10, search: 'trash rubbish waste' }),
  single('divider', 'Room divider', 'storage', 'divider-{}', { styles: styles('teal', 'coral', 'slate'), tall: 14, search: 'screen partition' }),
  single('cubicle-wall', 'Cubicle wall', 'desks', 'cubicle-{}', { styles: styles('slate', 'blue', 'green', 'coral'), tall: 12, search: 'partition divider' }),
  single('cubicle-side', 'Cubicle side wall', 'desks', 'cubicle-side-{}', { styles: styles('slate', 'blue', 'green', 'coral'), tall: 56, search: 'partition divider' }),
  // Tech and kitchen
  single('whiteboard', 'Whiteboard', 'tech', 'whiteboard-{}', {
    layer: 'wall', as: 'whiteboard', search: 'draw board',
    styles: [{ id: '0', name: 'Blank', color: '#eee9f4' }, { id: '1', name: 'Graph', color: '#e0705f' }, { id: '2', name: 'Charts', color: '#5b9fd0' }],
  }),
  single('tv', 'TV', 'tech', 'tv-{}', { styles: styles('dark', 'light'), tall: 14, search: 'screen' }),
  single('printer', 'Printer', 'tech', 'printer-{}', { styles: styles('light', 'dark') }),
  single('water', 'Water cooler', 'tech', 'water', { tall: 18 }),
  single('coffee-machine', 'Coffee machine', 'tech', 'vending', { as: 'vending', tall: 24, search: 'vending' }),
  single('snack-machine', 'Snack machine', 'tech', 'snacks', { tall: 24, search: 'vending' }),
  single('mini-fridge', 'Mini fridge', 'tech', 'fridge-mini', { tall: 22 }),
  single('sink', 'Sink', 'tech', 'sink', { tall: 26, search: 'kitchen' }),
  single('chalkboard', 'Chalkboard', 'tech', 'chalkboard', { tall: 16 }),
  single('projector-screen', 'Projector screen', 'tech', 'screen-{}', {
    layer: 'wall', search: 'presentation slides', styles: [{ id: 'slides', name: 'Slides', color: '#425ca0' }, { id: 'blank', name: 'Blank', color: '#f8f8fc' }],
  }),
  single('podium', 'Podium', 'tech', 'podium', { tall: 14, search: 'speaker stage presentation' }),
  single('cups', 'Cups', 'tech', 'cups', { layer: 'top', search: 'coffee tea mug food drink' }),
  single('fruit-bowl', 'Fruit bowl', 'tech', 'fruit-bowl', { layer: 'top', search: 'food' }),
  single('pizza', 'Pizza', 'tech', 'pizza', { layer: 'top', search: 'food' }),
  single('cake', 'Birthday cake', 'tech', 'cake', { layer: 'top', search: 'food party' }),
  // Plants
  single('plant-bushy', 'Bushy plant', 'plants', 'plant-bush', { tall: 16 }),
  single('fern', 'Fern', 'plants', 'plant-fern', { tall: 14 }),
  single('spiky-plant', 'Snake plant', 'plants', 'plant-spiky', { tall: 14 }),
  single('palm', 'Palm', 'plants', 'palm', { tall: 16, base: { w: 24, h: 16 } }),
  single('topiary', 'Potted tree', 'plants', 'topiary', { base: { w: 24, h: 16 } }),
  single('ficus', 'Ficus', 'plants', 'ficus', { base: { w: 22, h: 16 } }),
  single('ficus-tall', 'Tall ficus', 'plants', 'ficus-tall', { base: { w: 20, h: 14 } }),
  single('ficus-small', 'Small ficus', 'plants', 'ficus-small', { base: { w: 20, h: 14 } }),
  single('vase', 'Flower vase', 'plants', 'flower-{}', { layer: 'top', styles: styles('blue', 'pink', 'yellow') }),
  // Outdoors
  single('tree-birch', 'Birch', 'nature', 'tree-birch', { base: { w: 18, h: 12 }, search: 'tree' }),
  single('tree-oak', 'Oak tree', 'nature', 'tree-oak', { base: { w: 18, h: 12 } }),
  single('tree-maple', 'Maple tree', 'nature', 'tree-maple', { base: { w: 18, h: 12 } }),
  single('tree-autumn', 'Autumn tree', 'nature', 'tree-autumn', { base: { w: 18, h: 12 } }),
  single('tree-blossom', 'Blossom tree', 'nature', 'tree-blossom', { base: { w: 18, h: 12 } }),
  single('pine', 'Pine', 'nature', 'pine-big', { base: { w: 16, h: 12 }, search: 'tree' }),
  single('pine-small', 'Small pine', 'nature', 'pine-small', { base: { w: 14, h: 10 }, search: 'tree' }),
  single('bush', 'Bush', 'nature', 'bush-{}', { styles: styles('green', 'lime', 'rose', 'white'), tall: 18 }),
  single('pond', 'Pond', 'nature', 'pond', { search: 'water fish' }),
  single('flower-bed', 'Flower bed', 'nature', 'flowers-{}', {
    styles: [{ id: 'warm', name: 'Warm', color: '#ee6060' }, { id: 'cool', name: 'Cool', color: '#8880e8' }], tall: 14,
  }),
  single('rock', 'Rock', 'nature', 'rock'),
  single('lamp-post', 'Lamp post', 'nature', 'lamppost', { base: { w: 14, h: 8 }, search: 'light' }),
  single('palm-tree', 'Palm tree', 'nature', 'palm-tree', { base: { w: 16, h: 12 }, search: 'beach' }),
  single('fountain', 'Fountain', 'nature', 'fountain', { tall: 56, search: 'water' }),
  single('campfire', 'Campfire', 'nature', 'campfire', { tall: 24, search: 'fire' }),
  single('tent', 'Tent', 'nature', 'tent-{}', { styles: styles('orange', 'green', 'blue'), tall: 40, search: 'camp' }),
  single('barbecue', 'Barbecue', 'nature', 'barbecue', { tall: 14, search: 'grill food' }),
  single('beach-umbrella', 'Beach umbrella', 'nature', 'umbrella-{}', { styles: styles('red', 'blue', 'yellow'), base: { w: 12, h: 8 }, search: 'parasol' }),
  single('stepping-stones', 'Stepping stones', 'nature', 'stepping-stones', { layer: 'flat', search: 'path' }),
  single('stump', 'Tree stump', 'nature', 'stump', { tall: 16, search: 'wood' }),
  // Decor
  single('globe', 'Globe', 'decor', 'globe-{}', { styles: styles('gold', 'silver'), tall: 14 }),
  single('lectern', 'Lectern', 'decor', 'lectern', { base: { w: 24, h: 14 } }),
  single('books', 'Books', 'decor', 'books', { layer: 'flat' }),
  single('cushion', 'Cushion', 'decor', 'cushion-{}', { layer: 'flat', styles: styles('yellow', 'blue') }),
  single('cushions', 'Cushions', 'decor', 'cushions', { layer: 'flat' }),
  single('pool', 'Pool table', 'decor', 'pool-{}', {
    styles: [{ id: 'green', name: 'Green', color: '#739f87' }, { id: 'blue', name: 'Blue', color: '#4894e2' }, { id: 'teal', name: 'Teal', color: '#5b93a0' }], search: 'game',
  }),
  single('ping-pong', 'Ping pong table', 'decor', 'pingpong-{}', { styles: styles('blue', 'green'), search: 'game tennis' }),
  single('fireplace', 'Fireplace', 'decor', 'fireplace', { tall: 22, search: 'fire lounge' }),
  single('floor-lamp', 'Floor lamp', 'decor', 'floorlamp-{}', { styles: styles('yellow', 'coral', 'white'), base: { w: 14, h: 8 }, search: 'light lounge' }),
  single('fish-tank', 'Fish tank', 'decor', 'fish-tank', { tall: 24, search: 'aquarium pet' }),
  single('piano', 'Piano', 'decor', 'piano-{}', { styles: [BLACK, ...styles('brown', 'white')], tall: 26, search: 'music' }),
  single('guitar', 'Guitar', 'decor', 'guitar-{}', { styles: styles('oak', 'red', 'blue'), tall: 10, search: 'music' }),
  single('jukebox', 'Jukebox', 'decor', 'jukebox', { tall: 22, search: 'music' }),
  single('cat', 'Cat', 'decor', 'cat-{}', { styles: [...styles('orange', 'grey'), BLACK], tall: 10, search: 'pet animal' }),
  single('dog', 'Dog', 'decor', 'dog-{}', { styles: styles('tan', 'brown', 'white'), tall: 12, search: 'pet animal' }),
  single('ducks', 'Ducks', 'nature', 'ducks', { tall: 10, search: 'pet animal bird' }),
  single('balloons', 'Balloons', 'decor', 'balloons-{}', {
    styles: [{ id: 'bright', name: 'Bright', color: '#ec5458' }, { id: 'soft', name: 'Soft', color: '#c4b2ee' }], base: { w: 14, h: 8 }, search: 'party birthday',
  }),
  // On the wall
  single('window', 'Window', 'walls', 'pane-{}', { layer: 'wall', styles: styles('dark', 'white', 'wood') }),
  single('window-wide', 'Wide window', 'walls', 'pane-wide-{}', { layer: 'wall', styles: styles('dark', 'white', 'wood') }),
  single('window-house', 'House window', 'walls', 'win-{}', { layer: 'wall', styles: styles('red', 'tan', 'dark', 'orange') }),
  single('curtains', 'Curtains', 'walls', 'curtain-{}', { layer: 'wall', styles: styles('red', 'lilac', 'tan') }),
  single('clock', 'Clock', 'walls', 'clock', { layer: 'wall' }),
  single('wall-screen', 'Wall screen', 'walls', 'wall-screen', { layer: 'wall', search: 'tv' }),
  single('poster-waves', 'Waves poster', 'walls', 'poster-waves', { layer: 'wall', search: 'picture art' }),
  single('poster-shapes', 'Shapes poster', 'walls', 'poster-shapes', { layer: 'wall', search: 'picture art' }),
  single('pop-art', 'Pop art', 'walls', 'popart', { layer: 'wall', search: 'picture' }),
  single('lake-picture', 'Lake picture', 'walls', 'pic-lake', { layer: 'wall', search: 'art' }),
  single('sun-picture', 'Sun picture', 'walls', 'pic-sunrise', { layer: 'wall', search: 'art' }),
  single('pinboard', 'Pinboard', 'walls', 'corkboard', { layer: 'wall' }),
  single('noticeboard', 'Noticeboard', 'walls', 'noticeboard', { layer: 'wall' }),
  single('calendar', 'Calendar', 'walls', 'calendar', { layer: 'wall' }),
  single('certificate', 'Certificate', 'walls', 'cert-{}', { layer: 'wall', styles: styles('blue', 'green', 'red') }),
  single('coat-hooks', 'Coat hooks', 'walls', 'coat-hooks', { layer: 'wall' }),
  single('air-con', 'Air conditioner', 'walls', 'aircon', { layer: 'wall' }),
  single('neon', 'Neon sign', 'walls', 'neon-{}', {
    layer: 'wall', search: 'light', styles: [{ id: 'heart', name: 'Heart', color: '#ff70a8' }, { id: 'star', name: 'Star', color: '#ffdc68' }, { id: 'bolt', name: 'Lightning', color: '#68dcff' }],
  }),
  // Rugs
  single('rug-large', 'Large rug', 'rugs', 'rug-{}', { layer: 'flat', styles: styles('red', 'blue'), search: 'carpet' }),
  single('rug', 'Rug', 'rugs', 'rug-{}', { layer: 'flat', styles: styles('crimson', 'green', 'navy'), search: 'carpet' }),
  single('rug-square', 'Square rug', 'rugs', 'rug-purple', { layer: 'flat', search: 'carpet' }),
  single('rug-plain', 'Plain rug', 'rugs', 'rug-{}', { layer: 'flat', styles: styles('grey', 'leaf', 'straw'), search: 'carpet' }),
  single('rug-tall', 'Upright rug', 'rugs', 'rug-olive', { layer: 'flat', search: 'carpet' }),
  single('mat', 'Door mat', 'rugs', 'mat-{}', { layer: 'flat', styles: styles('red', 'green', 'blue') }),
]

const BY_ID = new Map(KINDS.map((k) => [k.id, k]))
export const kindById = (id: string) => BY_ID.get(id)

export interface Looks {
  k: string
  s?: string
  d?: ChairDir
}

// The pictures of one object, with the first style and direction where none (or an unknown one) is set.
export function partsOf(o: Looks): Part[] {
  const kind = kindById(o.k)
  if (!kind) return []
  const style = kind.styles?.find((s) => s.id === o.s)?.id ?? kind.styles?.[0].id ?? ''
  return kind.parts(style, dirOf(o))
}

export function dirOf(o: Looks): ChairDir {
  const dirs = kindById(o.k)?.dirs
  return dirs ? (dirs.includes(o.d!) ? o.d! : dirs[0]) : 'down'
}

export function sizeOf(o: Looks) {
  let w = 0
  let h = 0
  for (const p of partsOf(o)) {
    const f = FRAMES[p.frame]
    w = Math.max(w, p.dx + f[2])
    h = Math.max(h, p.dy + f[3])
  }
  return { w, h }
}
