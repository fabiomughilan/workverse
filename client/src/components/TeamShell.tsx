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
import { quiver } from '../theme/quiver'
import { AuraBackdrop } from '../theme/aura'

export type ShellSection = 'chat' | 'team' | 'meetings' | 'office'

const SECTIONS: { id: ShellSection; label: string; icon: ReactNode; heading: string }[] = [
  { id: 'chat', label: 'Chat', icon: <ChatOutlinedIcon />, heading: 'Chat' },
  { id: 'team', label: 'Team', icon: <GroupsOutlinedIcon />, heading: 'Team' },
  { id: 'meetings', label: 'Meetings', icon: <CalendarMonthOutlinedIcon />, heading: 'Meetings' },
  { id: 'office', label: 'Office', icon: <MeetingRoomOutlinedIcon />, heading: 'Office' },
]

const Root = styled.div<{ $backdrop: boolean }>`
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  background: ${(p) => (p.$backdrop ? 'transparent' : quiver.background)};
  color: ${quiver.foreground};
  font-family: ${quiver.font};

  /* Narrow screens: the sections move to a bottom bar, and the chrome gets out of the way. */
  @media (max-width: 760px) {
    flex-direction: column;
  }
`

const Rail = styled.nav`
  width: 4.75rem;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.75rem 0;
  background: rgba(12, 12, 12, 0.62);
  backdrop-filter: blur(18px) saturate(1.2);
  border-right: 1px solid ${quiver.border};

  .brand {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: ${quiver.radius.md};
    margin-bottom: 0.75rem;
    object-fit: cover;
  }

  @media (max-width: 760px) {
    order: 2;
    width: 100%;
    height: 4.25rem;
    flex-direction: row;
    justify-content: space-around;
    padding: 0.25rem 0.5rem;
    border-right: none;
    border-top: 1px solid ${quiver.border};

    .brand {
      display: none;
    }

    .MuiIconButton-root {
      width: 2.75rem;
      height: 2.75rem;
    }
  }
`

const RailButton = styled.button<{ $active: boolean }>`
  width: 4rem;
  padding: 0.5rem 0 0.375rem;
  border: none;
  border-radius: ${quiver.radius.md};
  /* Active item: a frosted glass tile with a light rim, not a coloured fill. */
  background: ${(p) => (p.$active ? 'rgba(255, 255, 255, 0.08)' : 'transparent')};
  backdrop-filter: ${(p) => (p.$active ? 'blur(10px) saturate(1.2)' : 'none')};
  box-shadow: ${(p) => (p.$active ? 'inset 0 0 0 1px rgba(255, 255, 255, 0.14), inset 0 1px 1px rgba(255, 255, 255, 0.12)' : 'none')};
  color: ${(p) => (p.$active ? quiver.foreground : quiver.mutedForeground)};
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  font: inherit;
  font-size: 0.75rem;
  line-height: 1;

  &:hover {
    background: ${quiver.accent};
    color: ${quiver.accentForeground};
  }

  &:focus-visible {
    outline: 2px solid ${quiver.ring};
    outline-offset: 2px;
  }
`

const RailSpacer = styled.div`
  flex: 1;

  @media (max-width: 760px) {
    display: none;
  }
`

const ListPane = styled.aside`
  width: 17.5rem;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: rgba(12, 12, 12, 0.62);
  backdrop-filter: blur(18px) saturate(1.2);
  border-right: 1px solid ${quiver.border};
`

const ListHeader = styled.header`
  padding: 1rem 1rem 0.75rem;
  border-bottom: 1px solid ${quiver.border};

  .label {
    font-size: 0.75rem;
    color: ${quiver.mutedForeground};
  }

  .name {
    font-size: 1rem;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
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
  padding: 1rem 1.5rem;
  border-bottom: 1px solid ${quiver.border};
  background: rgba(12, 12, 12, 0.5);
  backdrop-filter: blur(18px);

  h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.2;
  }

  .meta {
    margin-top: 0.125rem;
    color: ${quiver.mutedForeground};
    font-size: 0.75rem;
    line-height: 1.1rem;
  }
`

const Body = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
`

// An empty view: one sentence of context and one clear next action.
export const ShellEmptyState = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 2rem;
  text-align: center;

  h3 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.2;
  }

  p {
    margin: 0 0 0.5rem;
    max-width: 28rem;
    color: ${quiver.mutedForeground};
    font-size: 0.875rem;
    line-height: 1.5;
  }
`

interface Props {
  // Behind the workspace: the Aura video. Off when the game is in the pane.
  backdrop?: boolean
  section: ShellSection
  // Overrides the section name in the heading, e.g. the open channel.
  heading?: string
  onSectionChange: (section: ShellSection) => void
  teamName: string
  role: string
  // Optional middle column (used by chat for the channel list).
  list?: ReactNode
  onSwitchTeam: () => void
  onSignOut: () => void
  children: ReactNode
}

export default function TeamShell({ section, heading, onSectionChange, teamName, role, list, onSwitchTeam, onSignOut, children, backdrop = true }: Props) {
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0]
  const roleLabel = role === 'member' ? '' : ` · ${role}`
  const railIcon = { color: quiver.mutedForeground }

  return (
    <Root $backdrop={backdrop}>
      {backdrop && <AuraBackdrop />}
      <Rail aria-label="Workspace">
        <img className="brand" src="/logo-mark.svg" alt="Workverse" />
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
          <IconButton aria-label="Switch team" onClick={onSwitchTeam} sx={railIcon}>
            <SwapHorizIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Sign out" placement="right">
          <IconButton aria-label="Sign out" onClick={onSignOut} sx={railIcon}>
            <LogoutIcon />
          </IconButton>
        </Tooltip>
      </Rail>

      {list !== undefined && (
        <ListPane aria-label={`${current.heading} list`}>
          <ListHeader>
            <div className="label">Team</div>
            <div className="name">{teamName}</div>
          </ListHeader>
          {list}
        </ListPane>
      )}

      <Main>
        <TopBar>
          <div>
            <h2>{heading ?? current.heading}</h2>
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
