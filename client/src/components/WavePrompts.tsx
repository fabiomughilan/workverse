import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import { phaserEvents, Event } from '../events/EventCenter'
import { useAppSelector } from '../hooks'
import { gameScene, usePeople } from '../utils/people'

const WAVE_SHOWN_MS = 20000

// Sits below the "nearby" and call prompts.
const Stack = styled.div`
  position: fixed;
  top: 136px;
  left: 12px;
  right: 12px;
  pointer-events: none;
  z-index: 940;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
`

const Prompt = styled.div`
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 16px;
  background: #141414;
  color: #fafafa;
  border: 1px solid #262626;
  border-radius: 999px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  font-size: 14px;
  white-space: nowrap;

  .text {
    max-width: 240px;
    margin-right: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  @media (max-width: 760px) {
    flex-wrap: wrap;
    justify-content: center;
    padding: 10px 12px;
    border-radius: 16px;

    .text {
      width: 100%;
      max-width: 100%;
      margin: 0;
      text-align: center;
    }
  }
`

// Someone waved at me, or my avatar is on its way to someone.
export default function WavePrompts() {
  const people = usePeople()
  const walkingToId = useAppSelector((s) => s.user.walkingToId)
  // Each new wave gets a new `at`, so waving again restarts the time it stays up.
  const [waves, setWaves] = useState<{ id: string; at: number }[]>([])

  useEffect(() => {
    const onWave = (id: string) => setWaves((list) => [...list.filter((w) => w.id !== id), { id, at: Date.now() }])
    phaserEvents.on(Event.WAVE_RECEIVED, onWave)
    return () => {
      phaserEvents.off(Event.WAVE_RECEIVED, onWave)
    }
  }, [])

  useEffect(() => {
    if (!waves.length) return
    const timer = setTimeout(
      () => setWaves((list) => list.filter((w) => Date.now() - w.at < WAVE_SHOWN_MS)),
      Math.max(0, waves[0].at + WAVE_SHOWN_MS - Date.now())
    )
    return () => clearTimeout(timer)
  }, [waves])

  const answer = (id: string, action?: () => void) => () => {
    action?.()
    setWaves((list) => list.filter((w) => w.id !== id))
  }

  const walkingTo = people.find((p) => p.id === walkingToId)

  return (
    <Stack>
      {walkingTo && (
        <Prompt role="status">
          <span className="text">Walking to {walkingTo.name}</span>
          <Button size="small" variant="outlined" onClick={() => gameScene().stopWalking()}>
            Stop
          </Button>
        </Prompt>
      )}
      {waves.map(({ id }) => {
        const person = people.find((p) => p.id === id)
        if (!person) return null
        return (
          <Prompt key={id} role="status">
            <span className="text">👋 {person.name} waved to you</span>
            <Button size="small" variant="contained" onClick={answer(id, () => gameScene().walkToPlayer(id))}>
              Walk over
            </Button>
            <Button size="small" variant="outlined" onClick={answer(id, () => gameScene().network.wave(id))}>
              Wave back
            </Button>
            <Button size="small" onClick={answer(id)}>
              Dismiss
            </Button>
          </Prompt>
        )
      })}
    </Stack>
  )
}
