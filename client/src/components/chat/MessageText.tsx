import React, { ReactNode } from 'react'
import { blocksOf, inlineParts } from '../../utils/formatting'

const ONLY_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u

export const isOnlyEmoji = (text: string) => ONLY_EMOJI.test(text.trim())

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const TAGS = { bold: 'strong', italic: 'em', strike: 's' } as const

// A message with its formatting, its links clickable and the names of teammates picked out.
export default function MessageText({ text, names, myName }: { text: string; names: string[]; myName: string }) {
  const known = [...new Set([...names, myName].filter(Boolean))].sort((a, b) => b.length - a.length)
  const mention = known.length > 0 ? new RegExp(`(@(?:${known.map(escape).join('|')}))(?![\\p{L}\\p{N}])`, 'giu') : null

  const withMentions = (part: string): ReactNode =>
    mention
      ? part.split(mention).map((s, i) =>
          i % 2 ? (
            <span key={i} className={s.slice(1).toLowerCase() === myName.toLowerCase() ? 'mention me' : 'mention'}>{s}</span>
          ) : (
            s
          )
        )
      : part

  const inline = (words: string): ReactNode =>
    inlineParts(words).map((p, i) => {
      if (p.kind === 'text') return <React.Fragment key={i}>{withMentions(p.text)}</React.Fragment>
      if (p.kind === 'code') return <code key={i}>{p.text}</code>
      if (p.kind === 'link') {
        // The real address, when other words stand in for it.
        return <a key={i} href={p.href} title={p.text && p.href} target="_blank" rel="noopener noreferrer">{p.text ?? p.href}</a>
      }
      const Tag = TAGS[p.kind]
      return <Tag key={i}>{inline(p.text)}</Tag>
    })

  return (
    <>
      {blocksOf(text).map((b, i) => {
        if (b.kind === 'codeblock') return <pre key={i}>{b.text}</pre>
        if (b.kind === 'text') return <React.Fragment key={i}>{inline(b.text)}</React.Fragment>
        if (b.kind === 'quote') return <blockquote key={i}>{inline(b.text)}</blockquote>
        const items = b.items.map((item, n) => <li key={n}>{inline(item)}</li>)
        return b.kind === 'numbers' ? <ol key={i} start={b.start}>{items}</ol> : <ul key={i}>{items}</ul>
      })}
    </>
  )
}
