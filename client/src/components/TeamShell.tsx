import React, { ReactNode, useState } from 'react'
import styled from 'styled-components'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined'
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import LogoutIcon from '@mui/icons-material/Logout'

import { PHONE, workspaceText, ws } from '../theme/workspace'

export type ShellSection = 'home' | 'chat' | 'team' | 'meetings' | 'office'

const SECTIONS: { id: ShellSection; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <HomeOutlinedIcon /> },
  { id: 'office', label: 'Office', icon: <MeetingRoomOutlinedIcon /> },
  { id: 'chat', label: 'Chat', icon: <ChatOutlinedIcon /> },
  { id: 'meetings', label: 'Meetings', icon: <CalendarMonthOutlinedIcon /> },
  { id: 'team', label: 'Team', icon: <GroupsOutlinedIcon /> },
]

const Root = styled.div`
  ${workspaceText}
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  background: ${ws.frame};

  @media ${PHONE} {
    flex-direction: column;
  }
`

const Side = styled.nav`
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 84px;
  padding: 12px 4px;
  overflow-y: auto;
  color: ${ws.creamSoft};

  button {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  button:focus-visible {
    outline-color: ${ws.lamp};
    outline-offset: -2px;
  }

  .brand {
    position: relative;
    flex: none;
    margin-bottom: 10px;
    padding: 4px;
    border-radius: 14px;
  }

  .brand img {
    display: block;
    width: 44px;
    height: 44px;
    border-radius: 11px;
  }

  .brand svg {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 20px;
    height: 20px;
    border: 2px solid ${ws.frame};
    border-radius: 50%;
    background: ${ws.frameHigh};
    color: ${ws.cream};
  }

  .item {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    width: 100%;
    padding: 0;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 550;
    line-height: 1.2;
  }

  .icon {
    position: relative;
    display: grid;
    place-items: center;
    width: 48px;
    height: 44px;
    border-radius: 12px;
    transition: background 0.15s;
  }

  .item:hover .icon {
    background: ${ws.frameHover};
  }

  .item[aria-current] .icon {
    background: ${ws.frameHigh};
  }

  .item:hover,
  .item[aria-current] {
    color: ${ws.cream};
  }

  .item[aria-current] {
    font-weight: 700;
  }

  .count {
    position: absolute;
    top: -2px;
    right: -4px;
    display: grid;
    place-items: center;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 10px;
    background: ${ws.blue};
    color: #fff;
    font-size: 12px;
    font-weight: 650;
    line-height: 1;
  }

  @media ${PHONE} {
    order: 2;
    flex-direction: row;
    gap: 2px;
    width: 100%;
    padding: 6px 6px max(6px, env(safe-area-inset-bottom));
    overflow: visible;

    .brand {
      display: none;
    }

    .item {
      flex: 1;
      min-width: 0;
      gap: 1px;
    }

    .icon {
      height: 34px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .icon {
      transition: none;
    }
  }
`

const TeamName = styled.li`
  max-width: 260px;
  padding: 6px 16px 10px;
  font-weight: 650;
  overflow-wrap: anywhere;
`

// The page you are on, as a sheet with round corners beside the sidebar.
const Sheet = styled.div`
  flex: 1;
  display: flex;
  min-width: 0;
  min-height: 0;
  margin: 8px 8px 8px 0;
  overflow: hidden;
  border-radius: 14px;
  background: ${ws.lawn};

  @media ${PHONE} {
    margin: 0;
    border-radius: 0 0 14px 14px;
  }
`

const ListPane = styled.aside`
  flex: none;
  display: flex;
  flex-direction: column;
  width: 340px;
  min-height: 0;
  background: ${ws.mist};
  border-right: 1px solid ${ws.line};

  @media (max-width: 1000px) {
    width: 300px;
  }
`

const Main = styled.main`
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
`

// A page of the workspace: a big heading on the lawn, with white cards under it.
export const Page = styled.div<{ $width?: number }>`
  width: 100%;
  max-width: ${(p) => p.$width ?? 1000}px;
  padding: 34px 40px 40px;

  h1 {
    margin: 0 0 24px -0.03em;
    font-size: 48px;
    font-weight: 800;
    letter-spacing: -0.055em;
    line-height: 1;
  }

  @media ${PHONE} {
    padding: 22px 16px 28px;

    h1 {
      margin-bottom: 18px;
      font-size: 38px;
    }
  }
`

export const Unseen = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`

interface Props {
  section: ShellSection
  onSectionChange: (section: ShellSection) => void
  teamName: string
  unread: number
  // Optional middle column (used by chat for the channel list).
  list?: ReactNode
  onSwitchTeam: () => void
  onSignOut: () => void
  children: ReactNode
}

export default function TeamShell({ section, onSectionChange, teamName, unread, list, onSwitchTeam, onSignOut, children }: Props) {
  const [teamMenu, setTeamMenu] = useState<HTMLElement | null>(null)
  // Closes the menu, then does what was picked.
  const pick = (action: () => void) => () => {
    setTeamMenu(null)
    action()
  }

  return (
    <Root>
      <Side aria-label="Workspace">
        <button
          type="button"
          className="brand"
          aria-label={`Team menu, ${teamName}`}
          title={teamName}
          aria-haspopup="menu"
          aria-expanded={!!teamMenu}
          onClick={(e) => setTeamMenu(e.currentTarget)}
        >
          <img src="/logo-mark.svg" alt="" />
          <ExpandMoreIcon />
        </button>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="item"
            aria-current={s.id === section ? 'page' : undefined}
            onClick={() => onSectionChange(s.id)}
          >
            <span className="icon">
              {s.icon}
              {s.id === 'chat' && unread > 0 && (
                <span className="count">
                  {unread > 99 ? '99+' : unread}
                  <Unseen> unread</Unseen>
                </span>
              )}
            </span>
            {s.label}
          </button>
        ))}
      </Side>

      <Menu
        anchorEl={teamMenu}
        open={!!teamMenu}
        onClose={() => setTeamMenu(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: -8 }}
      >
        <TeamName role="presentation">{teamName}</TeamName>
        <Divider />
        <MenuItem onClick={pick(onSwitchTeam)}>
          <ListItemIcon>
            <SwapHorizIcon fontSize="small" />
          </ListItemIcon>
          Switch team
        </MenuItem>
        <MenuItem onClick={pick(onSignOut)}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>

      <Sheet>
        {list !== undefined && <ListPane>{list}</ListPane>}
        <Main>{children}</Main>
      </Sheet>
    </Root>
  )
}
