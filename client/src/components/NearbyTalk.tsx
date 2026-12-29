import React, { useEffect, useRef } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppDispatch, useAppSelector } from '../hooks'
import { ensureConversation, setActiveConversation, setMessagesOpen } from '../stores/MessagesStore'
import { sanitizeId } from '../util'

const Prompt = styled.div`
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 900;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 6px 6px 16px;
  background: #ffffff;
  color: #101828;
  border: 1px solid #e4e7ec;
  border-radius: 999px;
  box-shadow: 0 8px 24px rgba(16, 24, 40, 0.12);
  font-size: 14px;
  white-space: nowrap;

  .hint {
    color: #667085;
    font-size: 12px;
  }

  @media (max-width: 760px) {
    .hint {
      display: none;
    }
  }
`

function isRealName(name: string | undefined): name is string {
  return !!name && name.trim() !== '' && name !== 'Someone'
}

// Shown when someone walks close enough to talk. Press T or choose Call to start a video call.
// Chat opens the direct message panel.
export default function NearbyTalk() {
  const dispatch = useAppDispatch()
  const nearbySid = useAppSelector((s) => s.user.nearbyPlayerId)
  const playerNameMap = useAppSelector((s) => s.user.playerNameMap)
  const playerUserIdMap = useAppSelector((s) => s.user.playerUserIdMap)

  const name = nearbySid ? playerNameMap.get(sanitizeId(nearbySid)) : undefined
  const userId = nearbySid ? playerUserIdMap[nearbySid] : undefined
  const canTalk = !!nearbySid && !!userId && isRealName(name)

  const chat = () => {
    if (!userId || !isRealName(name)) return
    const info = { key: `dm:${userId}`, kind: 'dm' as const, title: name, target: userId }
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    dispatch(setMessagesOpen(true))
    ;(phaserGame.scene.keys.bootstrap as Bootstrap).network.openConversation(info)
  }

  const call = () => {
    if (!userId) return
    ;(phaserGame.scene.keys.bootstrap as Bootstrap).network.webRTC?.startCallWith(userId)
  }

  // The key handler reads the latest call function, so it is registered once.
  const callRef = useRef(call)
  callRef.current = call

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return
      callRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!canTalk) return null

  return (
    <Prompt role="status" aria-live="polite">
      <span>{name} is nearby</span>
      <Button size="small" variant="outlined" color="inherit" onClick={chat}>
        Chat
      </Button>
      <Button size="small" variant="contained" color="info" onClick={call}>
        Call
      </Button>
      <span className="hint">Press T to call</span>
    </Prompt>
  )
}
