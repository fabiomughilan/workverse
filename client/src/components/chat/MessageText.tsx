import React, { ReactNode } from 'react'

const LINK = /(https?:\/\/[^\s<>"]+)/g
const ONLY_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u

export const isOnlyEmoji = (text: string) => ONLY_EMOJI.test(text.trim())

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A message with its links clickable and the names of teammates picked out.
export default function MessageText({ text, names, myName }: { text: string; names: string[]; myName: string }) {
  const known = [...new Set([...names, myName].filter(Boolean))].sort((a, b) => b.length - a.length)
  const mention = known.length > 0 ? new RegExp(`(@(?:${known.map(escape).join('|')}))(?![\\p{L}\\p{N}])`, 'giu') : null

  const withMentions = (part: string, at: number): ReactNode =>
    mention
      ? part.split(mention).map((s, i) =>
          i % 2 ? (
            <span key={`${at}.${i}`} className={s.slice(1).toLowerCase() === myName.toLowerCase() ? 'mention me' : 'mention'}>{s}</span>
          ) : (
            s
          )
        )
      : part

  return (
    <>
      {text.split(LINK).map((part, i) => {
        if (i % 2 === 0) return <React.Fragment key={i}>{withMentions(part, i)}</React.Fragment>
        // A full stop or bracket after a link belongs to the sentence.
        const end = /[.,!?;:)\]]+$/.exec(part)?.[0] ?? ''
        const href = part.slice(0, part.length - end.length)
        return (
          <React.Fragment key={i}>
            <a href={href} target="_blank" rel="noopener noreferrer">{href}</a>
            {end}
          </React.Fragment>
        )
      })}
    </>
  )
}
