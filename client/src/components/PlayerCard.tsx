import React, { useState, useEffect, useRef } from 'react'
import styled, { keyframes, css } from 'styled-components'
import WorkIcon from '@mui/icons-material/Work'

import { phaserEvents, Event } from '../events/EventCenter'
import { useAppSelector } from '../hooks'
import { STATUS_CONFIG, PlayerStatus } from '../../../types/PlayerStatus'
import { getColorByString } from '../util'

const fadeIn = keyframes`
  from { opacity: 0; transform: scale(0.95) translateY(4px); }
  to   { opacity: 1; transform: scale(1)    translateY(0);   }
`

const Card = styled.div<{ $x: number; $y: number; $visible: boolean }>`
  position: fixed;
  left: ${(p) => p.$x + 16}px;
  top: ${(p) => p.$y - 20}px;
  transform: translateY(-100%);
  background: #ffffff;
  border: 1px solid #e5e5e5;
  border-radius: 12px;
  padding: 12px 16px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.6);
  z-index: 400;
  pointer-events: none;
  min-width: 180px;
  opacity: ${(p) => (p.$visible ? 1 : 0)};
  transition: opacity 0.15s;
  ${(p) =>
    p.$visible &&
    css`animation: ${fadeIn} 0.2s ease;`}
`

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`

const Avatar = styled.div<{ color: string }>`
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: ${(p) => p.color};
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
`

const Info = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`

const Name = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: #262626;
`

const JobTitle = styled.div`
  font-size: 11px;
  color: #737373;
  display: flex;
  align-items: center;
  gap: 4px;
`

const StatusPill = styled.div<{ color: string }>`
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 8px;
  padding: 3px 8px;
  border-radius: 10px;
  background: ${(p) => p.color}22;
  border: 1px solid ${(p) => p.color}55;
  font-size: 11px;
  color: ${(p) => p.color};
  width: fit-content;
`

const Dot = styled.span<{ color: string }>`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${(p) => p.color};
`

export default function PlayerCard() {
  const [state, setState] = useState<{ id: string; x: number; y: number } | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const playerNameMap = useAppSelector((s) => s.user.playerNameMap)
  const playerStatusMap = useAppSelector((s) => s.user.playerStatusMap)
  const playerJobTitleMap = useAppSelector((s) => s.user.playerJobTitleMap)

  useEffect(() => {
    const show = (id: string, x: number, y: number) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      setState({ id, x, y })
    }
    const hide = () => {
      timerRef.current = setTimeout(() => setState(null), 200)
    }
    phaserEvents.on(Event.SHOW_PLAYER_CARD, show)
    phaserEvents.on(Event.HIDE_PLAYER_CARD, hide)
    return () => {
      phaserEvents.off(Event.SHOW_PLAYER_CARD, show)
      phaserEvents.off(Event.HIDE_PLAYER_CARD, hide)
    }
  }, [])

  if (!state) return null

  const name = playerNameMap.get?.(state.id) ?? playerNameMap[state.id as any] ?? '?'
  const status = (playerStatusMap[state.id] ?? PlayerStatus.AVAILABLE) as PlayerStatus
  const jobTitle = playerJobTitleMap[state.id] ?? ''
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG[PlayerStatus.AVAILABLE]
  const color = getColorByString(name)
  const initials = name.slice(0, 2).toUpperCase()

  return (
    <Card $x={state.x} $y={state.y} $visible>
      <Row>
        <Avatar color={color}>{initials}</Avatar>
        <Info>
          <Name>{name}</Name>
          {jobTitle && (
            <JobTitle>
              <WorkIcon sx={{ fontSize: 10 }} />
              {jobTitle}
            </JobTitle>
          )}
        </Info>
      </Row>
      <StatusPill color={cfg.color}>
        <Dot color={cfg.color} />
        {cfg.label}
      </StatusPill>
    </Card>
  )
}
