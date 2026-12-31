// Messages are plain text with a few marks in them: **bold**, _italic_, ~~strike~~, `code`,
// [words](link), and lines that start with "- ", "1. " or "> ". Code blocks sit between ``` lines.

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; href: string; text?: string }
  | { kind: 'bold' | 'italic' | 'strike'; text: string }

export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'codeblock'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'bullets' | 'numbers'; items: string[]; start: number }

const INLINE = /`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*(\S(?:[^\n]*?\S)?)\*\*|~~(\S(?:[^\n]*?\S)?)~~|_(\S(?:[^\n]*?\S)?)_(?![\p{L}\p{N}_])|(https?:\/\/[^\s<>"]+)/gu
const WORD = /[\p{L}\p{N}_]/u

export function inlineParts(text: string): Inline[] {
  const parts: Inline[] = []
  const find = new RegExp(INLINE)
  let from = 0
  let m: RegExpExecArray | null
  while ((m = find.exec(text))) {
    const [all, code, words, target, bold, strike, italic, url] = m
    // The underscores in snake_case_names are not italics.
    if (italic && m.index > 0 && WORD.test(text[m.index - 1])) {
      find.lastIndex = m.index + 1
      continue
    }
    if (m.index > from) parts.push({ kind: 'text', text: text.slice(from, m.index) })
    from = m.index + all.length
    if (code) parts.push({ kind: 'code', text: code })
    else if (target) parts.push({ kind: 'link', href: target, text: words })
    else if (bold) parts.push({ kind: 'bold', text: bold })
    else if (strike) parts.push({ kind: 'strike', text: strike })
    else if (italic) parts.push({ kind: 'italic', text: italic })
    else {
      // A full stop or bracket after a link belongs to the sentence.
      const end = /[.,!?;:)\]]+$/.exec(url)?.[0].length ?? 0
      from -= end
      find.lastIndex = from
      parts.push({ kind: 'link', href: url.slice(0, url.length - end) })
    }
  }
  if (from < text.length) parts.push({ kind: 'text', text: text.slice(from) })
  return parts
}

export function blocksOf(text: string): Block[] {
  const blocks: Block[] = []
  text.split(/```[^\S\n]*\n?([\s\S]*?)\n?```\n?/).forEach((part, i) => {
    if (i % 2) blocks.push({ kind: 'codeblock', text: part })
    else if (part) linesInto(blocks, part)
  })
  return blocks
}

function linesInto(blocks: Block[], text: string) {
  const first = blocks.length
  for (const line of text.replace(/\n$/, '').split('\n')) {
    const last = blocks.length > first ? blocks[blocks.length - 1] : undefined
    const quote = /^> ?(.*)$/.exec(line)
    const bullet = /^[-*] (.+)$/.exec(line)
    const number = /^(\d{1,3})\. (.+)$/.exec(line)
    if (bullet) {
      if (last?.kind === 'bullets') last.items.push(bullet[1])
      else blocks.push({ kind: 'bullets', items: [bullet[1]], start: 1 })
    } else if (number) {
      if (last?.kind === 'numbers') last.items.push(number[2])
      else blocks.push({ kind: 'numbers', items: [number[2]], start: Number(number[1]) })
    } else {
      const kind = quote ? 'quote' : 'text'
      const words = quote ? quote[1] : line
      if (last?.kind === kind) last.text += `\n${words}`
      else blocks.push({ kind, text: words })
    }
  }
}

const plainInline = (text: string): string =>
  inlineParts(text).map((p) => (p.kind === 'link' ? p.text ?? p.href : p.kind === 'text' || p.kind === 'code' ? p.text : plainInline(p.text))).join('')

// The words without the marks, for previews and speech bubbles.
export function plainText(text: string): string {
  return blocksOf(text)
    .map((b) => {
      if (b.kind === 'codeblock') return b.text
      if ('items' in b) return b.items.map((item, i) => `${b.kind === 'numbers' ? `${b.start + i}.` : '•'} ${plainInline(item)}`).join('\n')
      return plainInline(b.text)
    })
    .join('\n')
}
