import React, { useState } from 'react'
import styled from 'styled-components'
import Popover from '@mui/material/Popover'
import InputBase from '@mui/material/InputBase'
import SearchIcon from '@mui/icons-material/Search'
import { useTheme } from '@mui/material/styles'

import { useAppDispatch } from '../../hooks'
import { setFocused } from '../../stores/ChatStore'
import { EMOJI_GROUPS } from '../../utils/emoji'

const RECENT_KEY = 'workverse_recent_emoji'
const MAX_RECENT = 12

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

const Box = styled.div<{ $line: string; $soft: string; $hover: string }>`
  width: 324px;
  max-width: calc(100vw - 32px);
  height: 340px;
  display: flex;
  flex-direction: column;

  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 12px;
    padding: 0 12px;
    min-height: 44px;
    border: 2px solid ${(p) => p.$line};
    border-radius: 8px;
  }

  .all {
    flex: 1;
    overflow-y: auto;
    padding: 0 12px 12px;
  }

  h3 {
    margin: 8px 0 4px;
    font-size: 14px;
    font-weight: 600;
    color: ${(p) => p.$soft};
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  }

  button {
    height: 44px;
    padding: 0;
    border: none;
    border-radius: 8px;
    background: none;
    font-size: 24px;
    line-height: 1;
    cursor: pointer;
  }

  button:hover {
    background: ${(p) => p.$hover};
  }

  p {
    margin: 12px 0;
    color: ${(p) => p.$soft};
  }
`

interface Props {
  anchor: HTMLElement | null
  onClose: () => void
  onPick: (emoji: string) => void
}

export default function EmojiPicker({ anchor, onClose, onPick }: Props) {
  const { palette } = useTheme()
  const dispatch = useAppDispatch()
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState(readRecent)

  const close = () => {
    setQuery('')
    dispatch(setFocused(false))
    onClose()
  }
  const pick = (emoji: string) => {
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(0, MAX_RECENT)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    setRecent(next)
    close()
    onPick(emoji)
  }

  const wanted = query.trim().toLowerCase()
  const all = EMOJI_GROUPS.flatMap((g) => g.emoji)
  const groups = wanted
    ? [{ name: 'Found', emoji: all.filter((e) => e.words.includes(wanted)) }]
    : [
        ...(recent.length > 0 ? [{ name: 'Recent', emoji: recent.map((emoji) => all.find((e) => e.emoji === emoji) ?? { emoji, words: emoji }) }] : []),
        ...EMOJI_GROUPS,
      ]

  return (
    <Popover
      open={!!anchor}
      anchorEl={anchor}
      onClose={close}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      slotProps={{ paper: { 'aria-label': 'Choose an emoji', role: 'dialog', sx: { borderRadius: '12px', border: 1, borderColor: 'divider', boxShadow: '0 8px 24px rgb(18 38 43 / 0.2)' } } }}
    >
      <Box $line={palette.divider} $soft={palette.text.secondary} $hover={palette.action.hover}>
        <div className="search">
          <SearchIcon fontSize="small" />
          <InputBase
            autoFocus
            fullWidth
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => dispatch(setFocused(true))}
            placeholder="Find an emoji"
            inputProps={{ 'aria-label': 'Find an emoji' }}
            sx={{ fontSize: 16 }}
          />
        </div>
        <div className="all">
          {groups.map((g) => (
            <section key={g.name} aria-label={g.name}>
              <h3>{g.name}</h3>
              <div className="grid">
                {g.emoji.map((e) => (
                  <button key={e.emoji} type="button" aria-label={e.words} title={e.words.split(' ')[0]} onClick={() => pick(e.emoji)}>
                    {e.emoji}
                  </button>
                ))}
              </div>
              {g.emoji.length === 0 && <p>No emoji for “{query.trim()}”.</p>}
            </section>
          ))}
        </div>
      </Box>
    </Popover>
  )
}
