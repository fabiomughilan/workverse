import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { Event, phaserEvents } from '../events/EventCenter'
import { useAppSelector } from '../hooks'
import { sanitizeId } from '../util'

const Prompt = styled.div`
  position: fixed;
  top: 76px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 950;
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
`

// Shown while we are ringing someone. Cancel ends the call before they answer.
export default function OutgoingCall() {
  const playerNameMap = useAppSelector((s) => s.user.playerNameMap)
  const playerUserIdMap = useAppSelector((s) => s.user.playerUserIdMap)
  const [calling, setCalling] = useState<string[]>([])

  useEffect(() => {
    const onStart = (peerId: string) =>
      setCalling((list) => (list.includes(peerId) ? list : [...list, peerId]))
    const onEnd = (peerId: string) => setCalling((list) => list.filter((id) => id !== peerId))
    phaserEvents.on(Event.OUTGOING_CALL, onStart)
    phaserEvents.on(Event.OUTGOING_CALL_ENDED, onEnd)
    return () => {
      phaserEvents.off(Event.OUTGOING_CALL, onStart)
      phaserEvents.off(Event.OUTGOING_CALL_ENDED, onEnd)
    }
  }, [])

  const peerId = calling[0]
  if (!peerId) return null

  // WebRTC keys calls by user id with non-alphanumerics replaced, so match on that form.
  const sid = Object.keys(playerUserIdMap).find(
    (key) => playerUserIdMap[key].replace(/[^0-9a-z]/gi, 'G') === peerId
  )
  const name = sid ? playerNameMap.get(sanitizeId(sid)) : undefined
  const webRTC = (phaserGame.scene.keys.bootstrap as Bootstrap).network.webRTC

  return (
    <Prompt role="status" aria-live="polite">
      <span>Calling {name && name !== 'Someone' ? name : 'Someone'}…</span>
      <Button size="small" variant="outlined" color="error" onClick={() => webRTC?.cancelOutgoingCall(peerId)}>
        Cancel
      </Button>
    </Prompt>
  )
}
