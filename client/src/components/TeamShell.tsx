import React, { ReactNode } from 'react'
import styled from 'styled-components'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import LogoutIcon from '@mui/icons-material/Logout'

export type ShellSection = 'chat' | 'team' | 'meetings' | 'office'

const SECTIONS: { id: ShellSection; label: string; icon: ReactNode; heading: string }[] = [
  { id: 'chat', label: 'Chat', icon: <ChatOutlinedIcon />, heading: 'Chat' },
  { id: 'team', label: 'Team', icon: <GroupsOutlinedIcon />, heading: 'Team' },
  { id: 'meetings', label: 'Meetings', icon: <CalendarMonthOutlinedIcon />, heading: 'Meetings' },
  { id: 'office', label: 'Office', icon: <MeetingRoomOutlinedIcon />, heading: 'Office' },
]

const Root = styled.div`
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  background: #161829;
  color: #e6e8ff;
  font-family: Arial, sans-serif;
`

const Rail = styled.nav`
  width: 76px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 0;
  background: #0f1020;
  border-right: 1px solid #2e3058;
`

const RailButton = styled.button<{ $active: boolean }>`
  width: 64px;
  padding: 8px 0;
  border: none;
  border-radius: 10px;
  background: ${(p) => (p.$active ? '#26294a' : 'transparent')};
  color: ${(p) => (p.$active ? '#41efc9' : '#aab0d6')};
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 11px;

  &:hover {
    background: #1f2140;
    color: #e6e8ff;
  }

  &:focus-visible {
    outline: 2px solid #41efc9;
    outline-offset: 2px;
  }
`

const RailSpacer = styled.div`
  flex: 1;
`

const ListPane = styled.aside`
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #1a1c33;
  border-right: 1px solid #2e3058;
`

const ListHeader = styled.header`
  padding: 16px;
  border-bottom: 1px solid #2e3058;
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const Main = styled.main`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
`

const TopBar = styled.header`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid #2e3058;
  background: #1a1c33;

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
  }

  .meta {
    color: #aab0d6;
    font-size: 13px;
  }
`

const Body = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
`

interface Props {
  section: ShellSection
  onSectionChange: (section: ShellSection) => void
  teamName: string
  role: string
  // Optional middle column (used by chat for the channel list).
  list?: ReactNode
  onSwitchTeam: () => void
  onSignOut: () => void
  children: ReactNode
}

export default function TeamShell({ section, onSectionChange, teamName, role, list, onSwitchTeam, onSignOut, children }: Props) {
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0]
  const roleLabel = role === 'member' ? '' : ` · ${role}`

  return (
    <Root>
      <Rail aria-label="Workspace">
        {SECTIONS.map((s) => (
          <RailButton
            key={s.id}
            type="button"
            $active={s.id === section}
            aria-current={s.id === section ? 'page' : undefined}
            onClick={() => onSectionChange(s.id)}
          >
            {s.icon}
            <span>{s.label}</span>
          </RailButton>
        ))}
        <RailSpacer />
        <Tooltip title="Switch team" placement="right">
          <IconButton aria-label="Switch team" onClick={onSwitchTeam} sx={{ color: '#aab0d6' }}>
            <SwapHorizIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Sign out" placement="right">
          <IconButton aria-label="Sign out" onClick={onSignOut} sx={{ color: '#aab0d6' }}>
            <LogoutIcon />
          </IconButton>
        </Tooltip>
      </Rail>

      {list !== undefined && (
        <ListPane aria-label={`${current.heading} list`}>
          <ListHeader>{teamName}</ListHeader>
          {list}
        </ListPane>
      )}

      <Main>
        <TopBar>
          <div>
            <h2>{current.heading}</h2>
            <div className="meta">
              {teamName}
              {roleLabel}
            </div>
          </div>
        </TopBar>
        <Body>{children}</Body>
      </Main>
    </Root>
  )
}
