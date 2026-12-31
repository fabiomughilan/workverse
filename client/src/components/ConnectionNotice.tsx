import { useEffect, useState } from 'react'
import styled, { keyframes } from 'styled-components'

import { useAppSelector } from '../hooks'

// Most breaks are over before this, and need no words.
const SHOW_AFTER_MS = 1200

const spin = keyframes`
  to { transform: rotate(360deg); }
`

const Notice = styled.div`
  position: fixed;
  top: calc(16px + env(safe-area-inset-top, 0px));
  left: 50%;
  transform: translateX(-50%);
  z-index: 2000;
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: max-content;
  max-width: calc(100vw - 32px);
  padding: 10px 16px;
  border-radius: 999px;
  background: #262626;
  color: #ffffff;
  font-size: 14px;
  line-height: 1.35;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
  pointer-events: none;

  span {
    flex: none;
    width: 14px;
    height: 14px;
    box-sizing: border-box;
    border: 2px solid rgba(255, 255, 255, 0.35);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: ${spin} 0.9s linear infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
    }
  }
`

function Reconnecting() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  if (!shown) return null
  return (
    <Notice>
      <span aria-hidden="true" />
      Connection lost. Reconnecting…
    </Notice>
  )
}

export default function ConnectionNotice() {
  const reconnecting = useAppSelector((state) => state.account.reconnecting)
  return <div role="status">{reconnecting && <Reconnecting />}</div>
}
