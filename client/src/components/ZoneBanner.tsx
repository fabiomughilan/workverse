import React from 'react'
import styled, { keyframes, css } from 'styled-components'
import VideocamIcon from '@mui/icons-material/Videocam'

import { useAppSelector } from '../hooks'

const slideIn = keyframes`
  from { transform: translateX(-50%) translateY(20px); opacity: 0; }
  to   { transform: translateX(-50%) translateY(0);   opacity: 1; }
`

const Banner = styled.div<{ $visible: boolean }>`
  position: fixed;
  bottom: 70px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  background: #1a1a2e;
  border: 1.5px solid #3498db;
  border-radius: 24px;
  padding: 8px 20px;
  color: #7ecef4;
  font-size: 13px;
  font-family: Arial, sans-serif;
  box-shadow: 0 4px 16px rgba(52,152,219,0.3);
  z-index: 100;
  pointer-events: none;
  opacity: ${(p) => (p.$visible ? 1 : 0)};
  transition: opacity 0.3s;
  ${(p) =>
    p.$visible &&
    css`
      animation: ${slideIn} 0.35s ease;
    `}
`

export default function ZoneBanner() {
  const currentZone = useAppSelector((state) => state.user.currentZone)

  return (
    <Banner $visible={!!currentZone}>
      <VideocamIcon sx={{ fontSize: 16, color: '#3498db' }} />
      {currentZone ? `${currentZone.label} — video auto-activated` : ''}
    </Banner>
  )
}
