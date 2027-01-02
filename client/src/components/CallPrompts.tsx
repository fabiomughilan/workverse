import React from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppSelector } from '../hooks'
import { SIDEWAYS, UPRIGHT } from '../theme/workspace'
import { callerOf } from '../utils/caller'

// Over every page, as a call can come while you read a chat. Centred on the page beside the sidebar.
const Place = styled.div`
  position: fixed;
  top: calc(16px + env(safe-area-inset-top, 0px));
  left: 96px;
  right: 12px;
  z-index: 1250;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;

  @media ${SIDEWAYS} {
    left: 76px;
  }

  @media ${UPRIGHT} {
    left: 12px;
  }
`

const Prompt = styled.div`
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  max-width: 100%;
  padding: 6px 6px 6px 16px;
  background: #ffffff;
  color: #101828;
  border: 1px solid #e4e7ec;
  border-radius: 999px;
  box-shadow: 0 8px 24px rgba(16, 24, 40, 0.18);
  font-size: 14px;
  line-height: 1.3;

  .words {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  button {
    flex: none;
    border-radius: 999px;
  }

  @media ${UPRIGHT} {
    width: 100%;

    .words {
      flex: 1;
    }
  }

  /* Easier to hit with a thumb. */
  @media (hover: none) {
    gap: 8px;
    font-size: 15px;

    button {
      min-height: 44px;
    }
  }
`

// Whether anything is shown, so that the office can keep its own prompts below.
export function useCallPrompts() {
  const { incoming, outgoing, ringing, ringingMe, joining } = useAppSelector((s) => s.call)
  return { incoming: incoming[0], outgoing: outgoing[0], ringing, ringingMe, joining, any: !!(incoming[0] || outgoing[0] || ringing || ringingMe || joining) }
}

export default function CallPrompts() {
  const { incoming, outgoing, ringing, ringingMe, joining } = useCallPrompts()
  // The names of the people in the office come from here.
  useAppSelector((s) => s.user.playerNameMap)
  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network
  const nameOf = (id: string) => callerOf(id)?.name ?? 'Someone'

  const asks = (key: string, name: string, onAccept: () => void, onDecline: () => void) => (
    <Prompt key={key} role="alertdialog" aria-label="Incoming call">
      <span className="words">{name} is calling</span>
      <Button size="small" variant="contained" color="success" onClick={onAccept}>
        Accept
      </Button>
      <Button size="small" variant="outlined" color="error" onClick={onDecline}>
        Decline
      </Button>
    </Prompt>
  )
  const waits = (key: string, words: string, onCancel: () => void) => (
    <Prompt key={key} role="status" aria-live="polite">
      <span className="words">{words}</span>
      <Button size="small" variant="outlined" color="error" onClick={onCancel}>
        Cancel
      </Button>
    </Prompt>
  )
  const stages = {
    entering: (name: string) => `Join the office to call ${name}`,
    ringing: (name: string) => `Calling ${name}…`,
    coming: (name: string) => `${name} is on the way…`,
  }

  return (
    <Place>
      {incoming && asks(incoming, nameOf(incoming), () => network().webRTC?.acceptCall(incoming), () => network().webRTC?.declineCall(incoming))}
      {ringingMe && asks(ringingMe.userId, ringingMe.name, () => network().calls.accept(ringingMe.userId), () => network().calls.decline(ringingMe.userId))}
      {outgoing && waits(outgoing, `Calling ${nameOf(outgoing)}…`, () => network().webRTC?.cancelOutgoingCall(outgoing))}
      {ringing && waits(ringing.userId, stages[ringing.stage](ringing.name), () => network().calls.cancel())}
      {joining && waits(joining.userId, `${joining.name} is waiting. Join to talk`, () => network().calls.stopJoining())}
    </Place>
  )
}
