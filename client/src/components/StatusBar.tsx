import React, { useState } from 'react'
import styled from 'styled-components'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import WorkIcon from '@mui/icons-material/Work'

import { PlayerStatus, STATUS_CONFIG } from '../../../types/PlayerStatus'
import { useAppSelector, useAppDispatch } from '../hooks'
import { setMyStatus } from '../stores/UserStore'
import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'

const Container = styled.div`
  position: fixed;
  bottom: 16px;
  left: 16px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  z-index: 100;
`

const StatusChip = styled.div<{ $borderColor: string }>`
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 2px solid ${(p) => p.$borderColor};
  border-radius: 20px;
  padding: 5px 12px;
  cursor: pointer;
  color: #0a0a0a;
  font-size: 13px;
  font-family: Arial, sans-serif;
  box-shadow: 0 2px 6px rgba(0,0,0,0.4);
  transition: opacity 0.2s;
  user-select: none;

  &:hover {
    opacity: 0.85;
  }
`

const Dot = styled.span<{ color: string }>`
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: ${(p) => p.color};
  flex-shrink: 0;
`

const JobTitleBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.8);
  border-radius: 10px;
  padding: 2px 8px;
  color: #737373;
  font-size: 11px;
  font-family: Arial, sans-serif;
`

const MenuDot = styled.span<{ color: string }>`
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: ${(p) => p.color};
  margin-right: 10px;
  flex-shrink: 0;
`

export default function StatusBar() {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const myStatus = useAppSelector((state) => state.user.myStatus)
  const myJobTitle = useAppSelector((state) => state.user.myJobTitle)
  const loggedIn = useAppSelector((state) => state.user.loggedIn)
  const dispatch = useAppDispatch()

  if (!loggedIn) return null

  const cfg = STATUS_CONFIG[myStatus]

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget)
  }

  const handleSelect = (status: PlayerStatus) => {
    setAnchorEl(null)
    dispatch(setMyStatus(status))
    try {
      const game = phaserGame.scene.keys.game as Game
      game.myPlayer.setPlayerStatus(status)
      game.network.updateStatus(status)
    } catch {}
  }

  return (
    <Container>
      {myJobTitle && (
        <JobTitleBadge>
          <WorkIcon sx={{ fontSize: 11, color: '#737373' }} />
          {myJobTitle}
        </JobTitleBadge>
      )}
      <Tooltip title="Click to change status" placement="right">
        <StatusChip $borderColor={cfg.color} onClick={handleClick}>
          <Dot color={cfg.color} />
          {cfg.label}
        </StatusChip>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        {Object.values(PlayerStatus).map((status) => (
          <MenuItem
            key={status}
            selected={status === myStatus}
            onClick={() => handleSelect(status)}
            sx={{ fontSize: 14 }}
          >
            <MenuDot color={STATUS_CONFIG[status].color} />
            {STATUS_CONFIG[status].label}
          </MenuItem>
        ))}
      </Menu>
    </Container>
  )
}
