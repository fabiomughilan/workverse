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
  top: 16px;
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

// Shown when another player calls you. Accept joins the call; Decline ends it for them.
export default function IncomingCall() {
  const playerNameMap = useAppSelector((s) => s.user.playerNameMap)
  const playerUserIdMap = useAppSelector((s) => s.user.playerUserIdMap)
  const [ringing, setRinging] = useState<string[]>([])

  useEffect(() => {
    const onIncoming = (peerId: string) =>
      setRinging((list) => (list.includes(peerId) ? list : [...list, peerId]))
    const onEnded = (peerId: string) => setRinging((list) => list.filter((id) => id !== peerId))
    phaserEvents.on(Event.INCOMING_CALL, onIncoming)
    phaserEvents.on(Event.INCOMING_CALL_ENDED, onEnded)
    return () => {
      phaserEvents.off(Event.INCOMING_CALL, onIncoming)
      phaserEvents.off(Event.INCOMING_CALL_ENDED, onEnded)
    }
  }, [])

  const peerId = ringing[0]
  if (!peerId) return null

  // WebRTC keys calls by user id with non-alphanumerics replaced, so match on that form.
  const sid = Object.keys(playerUserIdMap).find(
    (key) => playerUserIdMap[key].replace(/[^0-9a-z]/gi, 'G') === peerId
  )
  const name = sid ? playerNameMap.get(sanitizeId(sid)) : undefined
  const webRTC = (phaserGame.scene.keys.bootstrap as Bootstrap).network.webRTC

  return (
    <Prompt role="alertdialog" aria-label="Incoming call">
      <span>{name && name !== 'Someone' ? name : 'Someone'} is calling</span>
      <Button size="small" variant="contained" color="success" onClick={() => webRTC?.acceptCall(peerId)}>
        Accept
      </Button>
      <Button size="small" variant="outlined" color="error" onClick={() => webRTC?.declineCall(peerId)}>
        Decline
      </Button>
    </Prompt>
  )
}
