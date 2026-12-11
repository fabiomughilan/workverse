import React, { useState } from 'react'
import styled, { keyframes } from 'styled-components'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import GroupsIcon from '@mui/icons-material/Groups'
import CloseIcon from '@mui/icons-material/Close'
import WorkIcon from '@mui/icons-material/Work'

import { useAppSelector } from '../hooks'
import { STATUS_CONFIG, PlayerStatus } from '../../../types/PlayerStatus'
import { getColorByString } from '../util'

const slideIn = keyframes`
  from { transform: translateX(100%); }
  to   { transform: translateX(0); }
`

const ToggleBtn = styled.button`
  position: fixed;
  top: 16px;
  right: 16px;
  background: #141414;
  border: 1.5px solid #262626;
  border-radius: 10px;
  padding: 8px 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #fafafa;
  font-size: 12px;
  font-family: Arial, sans-serif;
  cursor: pointer;
  z-index: 300;
  box-shadow: 0 2px 8px rgba(0,0,0,0.4);
  transition: border-color 0.15s;

  &:hover { border-color: #525252; }
`

const OnlineDot = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #2ecc71;
  display: inline-block;
`

const Sidebar = styled.div`
  position: fixed;
  top: 0;
  right: 0;
  width: 260px;
  height: 100vh;
  background: rgba(20, 20, 20, 0.85);
  backdrop-filter: blur(16px);
  border-left: 1px solid #262626;
  display: flex;
  flex-direction: column;
  z-index: 300;
  animation: ${slideIn} 0.25s ease;
`

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 12px;
  border-bottom: 1px solid #262626;

  .title {
    font-size: 14px;
    font-weight: 700;
    color: #fafafa;
    display: flex;
    align-items: center;
    gap: 6px;
  }
`

const List = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-thumb { background: #333333; border-radius: 4px; }
`

const SectionLabel = styled.div`
  font-size: 10px;
  font-weight: 700;
  color: #a3a3a3;
  letter-spacing: 0.8px;
  text-transform: uppercase;
  padding: 8px 14px 4px;
`

const PlayerRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 14px;
  border-radius: 8px;
  margin: 0 6px;
  transition: background 0.15s;
  cursor: default;

  &:hover { background: rgba(255, 255, 255, 0.05); }
`

const Avatar = styled.div<{ color: string }>`
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: ${(p) => p.color};
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
  position: relative;
`

const StatusDot = styled.span<{ color: string }>`
  position: absolute;
  bottom: -1px;
  right: -1px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: ${(p) => p.color};
  border: 2px solid #141414;
`

const PlayerInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
`

const PlayerName = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: #fafafa;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

const PlayerJobTitle = styled.div`
  font-size: 10px;
  color: #a3a3a3;
  display: flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

// Status display order
const STATUS_ORDER: PlayerStatus[] = [
  PlayerStatus.AVAILABLE,
  PlayerStatus.BUSY,
  PlayerStatus.IN_MEETING,
  PlayerStatus.AWAY,
  PlayerStatus.DND,
]

export default function TeamSidebar() {
  const [open, setOpen] = useState(false)
  const loggedIn = useAppSelector((s) => s.user.loggedIn)
  const playerNameMap = useAppSelector((s) => s.user.playerNameMap)
  const playerStatusMap = useAppSelector((s) => s.user.playerStatusMap)
  const playerJobTitleMap = useAppSelector((s) => s.user.playerJobTitleMap)
  const myName = useAppSelector((s) => s.user.savedProfile?.name ?? '')
  const myStatus = useAppSelector((s) => s.user.myStatus)
  const myJobTitle = useAppSelector((s) => s.user.myJobTitle)

  if (!loggedIn) return null

  // Build roster: others from map + myself
  const others: Array<{ id: string; name: string; status: PlayerStatus; jobTitle: string }> = []

  const nameEntries: [string, string][] = playerNameMap instanceof Map
    ? Array.from(playerNameMap.entries())
    : Object.entries(playerNameMap as unknown as Record<string, string>)

  for (const [id, name] of nameEntries) {
    if (!name) continue
    others.push({
      id,
      name,
      status: (playerStatusMap[id] ?? PlayerStatus.AVAILABLE) as PlayerStatus,
      jobTitle: playerJobTitleMap[id] ?? '',
    })
  }

  const me = myName
    ? [{ id: 'me', name: `${myName} (you)`, status: myStatus, jobTitle: myJobTitle }]
    : []

  const all = [...me, ...others]
  const totalOnline = all.length

  // Group by status order
  const grouped = STATUS_ORDER.map((status) => ({
    status,
    players: all.filter((p) => p.status === status),
  })).filter((g) => g.players.length > 0)

  return (
    <>
      <Tooltip title="Team roster" placement="left">
        <ToggleBtn onClick={() => setOpen((v) => !v)}>
          <GroupsIcon sx={{ fontSize: 15 }} />
          <OnlineDot />
          {totalOnline}
        </ToggleBtn>
      </Tooltip>

      {open && (
        <Sidebar>
          <Header>
            <span className="title">
              <GroupsIcon sx={{ fontSize: 15 }} />
              Team — {totalOnline} online
            </span>
            <IconButton size="small" onClick={() => setOpen(false)}>
              <CloseIcon sx={{ fontSize: 15, color: '#a3a3a3' }} />
            </IconButton>
          </Header>
          <List>
            {grouped.map(({ status, players }) => (
              <div key={status}>
                <SectionLabel>
                  {STATUS_CONFIG[status].label} · {players.length}
                </SectionLabel>
                {players.map((p) => {
                  const color = getColorByString(p.name)
                  const cfg = STATUS_CONFIG[p.status]
                  return (
                    <PlayerRow key={p.id}>
                      <Avatar color={color}>
                        {p.name.slice(0, 2).toUpperCase()}
                        <StatusDot color={cfg.color} />
                      </Avatar>
                      <PlayerInfo>
                        <PlayerName>{p.name}</PlayerName>
                        {p.jobTitle && (
                          <PlayerJobTitle>
                            <WorkIcon sx={{ fontSize: 9 }} />
                            {p.jobTitle}
                          </PlayerJobTitle>
                        )}
                      </PlayerInfo>
                    </PlayerRow>
                  )
                })}
              </div>
            ))}
          </List>
        </Sidebar>
      )}
    </>
  )
}
