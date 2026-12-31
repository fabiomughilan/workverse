// The look of the workspace: sign-in, Home, Chat, Team, Meetings and the office page before you
// go in. It matches the landing page. The game's own panels keep the dark theme in quiver.ts.
import React from 'react'
import styled, { css } from 'styled-components'
import { createTheme } from '@mui/material/styles'
import '@fontsource-variable/geist'

import { DownIcon } from '../icons'

export const ws = {
  night: '#1b3240',
  nightDeep: '#17242c',
  // Around the page: the sidebar and the edge.
  frame: '#0f1619',
  frameHover: '#1a2529',
  frameHigh: '#263338',
  lawn: '#d9eed9',
  paper: '#ffffff',
  mist: '#eef7ec',
  ink: '#12262b',
  inkSoft: '#4a6066',
  cream: '#f3f7ec',
  creamSoft: '#b9c8c6',
  line: '#d6e6d7',
  field: '#7f9a88',
  lamp: '#ffd35c',
  lampEdge: '#b98913',
  blue: '#3f51d6',
  red: '#b3261e',
  free: '#2f9e5b',
  busy: '#d6453d',
  away: '#c98a1b',
  font: '"Geist Variable", system-ui, sans-serif',
} as const

// Below this width the sidebar becomes a bar along the bottom.
export const PHONE = '(max-width: 760px)'

// A phone held upright. Its bar floats over the page, which keeps --bar-room free at the end for it.
export const UPRIGHT = '(max-width: 519px), (max-width: 760px) and (min-height: 501px)'

// A phone held sideways: wide but very short. Goes after PHONE, because many of them match both.
// The width leaves out an upright phone with its keyboard open.
export const SIDEWAYS = '(max-height: 500px) and (min-width: 520px)'

// The one yellow button on a screen.
const lampButton = {
  backgroundColor: ws.lamp,
  color: ws.ink,
  boxShadow: `0 3px 0 ${ws.lampEdge}`,
  transition: 'transform .2s ease-out, box-shadow .2s ease-out',
  '&:hover': { backgroundColor: ws.lamp, transform: 'translateY(-2px)', boxShadow: `0 5px 0 ${ws.lampEdge}` },
  '&:active': { transform: 'translateY(3px)', boxShadow: `0 0 0 ${ws.lampEdge}` },
  '&.Mui-disabled': { backgroundColor: '#e3e8de', color: ws.inkSoft, boxShadow: 'none' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover, &:active': { transform: 'none' } },
}

const outlineButton = {
  border: '2px solid rgb(18 38 43 / 0.25)',
  color: ws.ink,
  '&:hover': { border: `2px solid ${ws.ink}`, backgroundColor: 'transparent' },
  '&.Mui-disabled': { border: '2px solid rgb(18 38 43 / 0.12)' },
}

export const workspaceMuiTheme = createTheme({
  palette: {
    mode: 'light',
    background: { default: ws.lawn, paper: ws.paper },
    text: { primary: ws.ink, secondary: ws.inkSoft },
    divider: ws.line,
    action: { selected: '#dfeedd', hover: ws.mist },
    primary: { main: ws.blue },
    secondary: { main: ws.blue },
    error: { main: ws.red },
    success: { main: ws.free },
    warning: { main: ws.away },
    info: { main: ws.blue },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: ws.font,
    subtitle1: { fontWeight: 650 },
    subtitle2: { fontSize: 16, fontWeight: 650 },
    body2: { fontSize: 15 },
    caption: { fontSize: 14 },
    button: { textTransform: 'none', fontWeight: 600, fontSize: 15, letterSpacing: 0 },
  },
  components: {
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: { root: { '&.Mui-focusVisible': { outline: `3px solid ${ws.blue}`, outlineOffset: 3 } } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 44, borderRadius: 8, paddingInline: 16 } },
      variants: [
        { props: { variant: 'contained' }, style: lampButton },
        { props: { variant: 'outlined' }, style: outlineButton },
        { props: { size: 'large' }, style: { minHeight: 52, fontSize: 17, fontWeight: 650, letterSpacing: '-0.015em' } },
      ],
    },
    MuiSelect: { defaultProps: { IconComponent: DownIcon } },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          minHeight: 44,
          paddingInline: 16,
          border: '2px solid rgb(18 38 43 / 0.25)',
          color: ws.ink,
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: ws.night, color: ws.cream },
        },
      },
    },
    // Labels sit above the box, so they stay readable while you type.
    MuiInputLabel: {
      defaultProps: { shrink: true },
      styleOverrides: {
        root: {
          position: 'static',
          transform: 'none',
          maxWidth: 'none',
          marginBottom: 6,
          fontSize: 15,
          fontWeight: 600,
          color: ws.ink,
          '&.Mui-focused': { color: ws.ink },
        },
      },
    },
    MuiOutlinedInput: {
      defaultProps: { notched: false },
      styleOverrides: {
        root: {
          minHeight: 48,
          backgroundColor: ws.paper,
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: ws.inkSoft },
          '&.Mui-focused': { outline: '3px solid rgb(63 81 214 / 0.3)' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: ws.blue },
        },
        // A text area sets its own padding.
        input: { '&:not(textarea)': { padding: '14.5px 14px' } },
        notchedOutline: { top: 0, borderWidth: 2, borderColor: ws.field, '& legend': { display: 'none' } },
      },
    },
    MuiFormHelperText: { styleOverrides: { root: { marginInline: 0, fontSize: 14 } } },
    MuiChip: { styleOverrides: { root: { borderRadius: 6, fontSize: 13 } } },
    MuiPaper: { styleOverrides: { root: { boxShadow: 'none' } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 12, boxShadow: '0 16px 48px rgb(18 38 43 / 0.3)' } } },
    MuiMenu: { styleOverrides: { paper: { border: `1px solid ${ws.line}`, boxShadow: '0 8px 24px rgb(18 38 43 / 0.18)' } } },
    MuiAlert: { styleOverrides: { root: { fontSize: 15 } } },
  },
})

// Text, links and focus rings for everything inside a workspace screen.
export const workspaceText = css`
  font-family: ${ws.font};
  font-size: 16px;
  line-height: 1.45;
  color: ${ws.ink};
  color-scheme: light;

  /* :where keeps this weak, so the game's own focus rings win inside the office. */
  :where(&) :where(a, button):focus-visible {
    outline: 3px solid ${ws.blue};
    outline-offset: 3px;
  }
`

// A white card on the lawn.
export const Panel = styled.section`
  background: ${ws.paper};
  border-radius: 12px;
  box-shadow: 0 3px 0 rgb(18 38 43 / 0.12);
`

// White initials stay above 4.5:1 on each of these.
const AVATAR_COLORS = ['#3f51d6', '#1b3240', '#2b7a4b', '#9a4a32', '#7a3f8f', '#1f6f7a']

// The same name always gets the same colour.
export function avatarColor(name: string) {
  let n = 2166136261
  for (const ch of name) n = Math.imul(n ^ ch.charCodeAt(0), 16777619)
  return AVATAR_COLORS[((n ^ (n >>> 15)) >>> 0) % AVATAR_COLORS.length]
}

const Circle = styled.span<{ $size: number; $color: string }>`
  flex: none;
  display: grid;
  place-items: center;
  overflow: hidden;
  width: ${(p) => p.$size}px;
  height: ${(p) => p.$size}px;
  border-radius: 50%;
  background: ${(p) => p.$color};
  color: #fff;
  font-size: ${(p) => Math.round(p.$size * 0.36)}px;
  font-weight: 650;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase()
}

// A photo, or initials. The name is always written next to it, so it is hidden from screen readers.
export function Face({ name, photo, size = 40 }: { name: string; photo?: string; size?: number }) {
  return (
    <Circle $size={size} $color={avatarColor(name)} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials(name)}
    </Circle>
  )
}
