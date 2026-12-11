// Aura visual system, from the design spec: a looping background video behind the
// screens, a shiny gradient headline, and liquid-glass panels. Used by the sign-in,
// connecting, lobby and workspace screens.
import React from 'react'
import styled, { keyframes } from 'styled-components'
import useMediaQuery from '@mui/material/useMediaQuery'

// Looping background video, re-encoded from the Aura spec's clip to 1280x720 with no audio
// (about 600 KB, down from 16.5 MB). Served from the app itself, so it loads with the page.
export const AURA_VIDEO = '/media/aura-backdrop.mp4'

export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

const shinyKf = keyframes`
  from { background-position: -200% center; }
  to { background-position: 200% center; }
`

const riseKf = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
`

const Layer = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  background: radial-gradient(900px circle at 50% 0%, rgba(37, 99, 235, 0.18), transparent 70%), #0c0c0c;

  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.45;
  }

  /* Scrim: keeps text readable over the footage. */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(12, 12, 12, 0.45) 0%, rgba(12, 12, 12, 0.85) 100%);
  }
`

// The video is skipped for reduced motion: the glow and scrim stay as a still background.
export function AuraBackdrop() {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  return (
    <Layer aria-hidden="true">
      {!reduced && <video src={AURA_VIDEO} autoPlay loop muted playsInline />}
    </Layer>
  )
}

// Shiny gradient text for the key word in a headline. The light stops keep it readable on dark.
export const ShinyText = styled.span`
  display: inline-block;
  background-image: linear-gradient(
    to right,
    #93c5fd 0%,
    #a4f4fd 25%,
    #ffffff 50%,
    #00d2ff 75%,
    #93c5fd 100%
  );
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  animation: ${shinyKf} 6s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`

// Liquid-glass panel: a dark translucent surface, a blur, and a bright top-to-bottom rim.
export const GlassPanel = styled.div`
  position: relative;
  overflow: hidden;
  width: fit-content;
  max-width: calc(100vw - 48px);
  border-radius: 20px;
  padding: clamp(20px, 5vw, 28px);
  background: rgba(12, 12, 12, 0.62);
  backdrop-filter: blur(18px) saturate(1.2);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.1), 0 24px 64px rgba(0, 0, 0, 0.45);
  animation: ${riseKf} 0.7s ${EASE} both;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    padding: 1.4px;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.45) 0%,
      rgba(255, 255, 255, 0.15) 20%,
      rgba(255, 255, 255, 0) 40%,
      rgba(255, 255, 255, 0) 60%,
      rgba(255, 255, 255, 0.15) 80%,
      rgba(255, 255, 255, 0.45) 100%
    );
    -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`

// Full-screen stage for the centred screens (sign-in, team picking, connecting).
export const AuraStage = styled.div`
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 24px;
  color: #fafafa;
  font-family: 'Inter', system-ui, sans-serif;
`
