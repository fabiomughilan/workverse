import React, { ReactNode } from 'react'
import styled, { css } from 'styled-components'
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
  { id: 'chat', label: 'Chat', icon: <ChatOutlinedIcon /> },
  { id: 'team', label: 'Team', icon: <GroupsOutlinedIcon /> },
  { id: 'meetings', label: 'Meetings', icon: <CalendarMonthOutlinedIcon /> },
  { id: 'office', label: 'Office', icon: <MeetingRoomOutlinedIcon /> },
]

const Root = styled.div`
  ${workspaceText}
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  background: ${ws.lawn};

  @media ${PHONE} {
    flex-direction: column;
  }
`

// Icons with small labels: on medium screens, and while the office needs the room.
const slim = css`
  width: 5rem;
  padding: 14px 6px 8px;

  .brand span,
  .team {
    display: none;
  }

  .brand {
    justify-content: center;
    padding: 0;
    margin-bottom: 12px;
  }

  .item {
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    min-height: 56px;
    padding: 4px 0;
    font-size: 13px;
    text-align: center;
    line-height: 1.2;
  }

  .count {
    position: absolute;
    top: 2px;
    left: 54%;
    margin: 0;
  }
`

const Side = styled.nav<{ $slim: boolean }>`
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 248px;
  padding: 22px 14px 14px;
  overflow-y: auto;
  background: ${ws.night};
  color: ${ws.cream};

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 10px;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.03em;
  }

  .brand img {
    display: block;
    width: 34px;
    height: 34px;
    border-radius: 9px;
  }

  .team {
    margin: 0;
    padding: 18px 10px 12px;
    color: ${ws.creamSoft};
    font-size: 15px;
    overflow-wrap: anywhere;
  }

  .item {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 46px;
    padding: 0 10px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: ${ws.creamSoft};
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .item:hover,
  .item[aria-current] {
    background: ${ws.nightDeep};
    color: ${ws.cream};
  }

  .item:focus-visible {
    outline-color: ${ws.lamp};
    outline-offset: -3px;
  }

  .count {
    min-width: 22px;
    height: 22px;
    margin-left: auto;
    padding: 0 6px;
    display: inline-grid;
    place-items: center;
    border-radius: 11px;
    background: ${ws.blue};
    color: #fff;
    font-size: 13px;
    font-weight: 650;
    line-height: 1;
  }

  .space {
    flex: 1;
  }

  ${(p) => p.$slim && slim}

  @media (max-width: 1000px) {
    ${slim}
  }

  @media ${PHONE} {
    order: 2;
    flex-direction: row;
    gap: 2px;
    width: 100%;
    padding: 6px 6px max(6px, env(safe-area-inset-bottom));
    overflow: visible;

    .brand,
    .space,
    .account {
      display: none;
    }

    .item {
      flex: 1;
      min-width: 0;
      width: auto;
    }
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
  // Gives the office more room while you are in it.
  slim?: boolean
  // Optional middle column (used by chat for the channel list).
  list?: ReactNode
  onSwitchTeam: () => void
  onSignOut: () => void
  children: ReactNode
}

export default function TeamShell({ section, onSectionChange, teamName, unread, slim = false, list, onSwitchTeam, onSignOut, children }: Props) {
  return (
    <Root>
      <Side aria-label="Workspace" $slim={slim}>
        <div className="brand">
          <img src="/logo-mark.svg" alt="" />
          <span>Workverse</span>
        </div>
        <p className="team">{teamName}</p>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="item"
            aria-current={s.id === section ? 'page' : undefined}
            onClick={() => onSectionChange(s.id)}
          >
            {s.icon}
            <span>{s.label}</span>
            {s.id === 'chat' && unread > 0 && (
              <span className="count">
                {unread > 99 ? '99+' : unread}
                <Unseen> unread</Unseen>
              </span>
            )}
          </button>
        ))}
        <span className="space" />
        <button type="button" className="item account" onClick={onSwitchTeam}>
          <SwapHorizIcon />
          <span>Switch team</span>
        </button>
        <button type="button" className="item account" onClick={onSignOut}>
          <LogoutIcon />
          <span>Sign out</span>
        </button>
      </Side>

      {list !== undefined && <ListPane>{list}</ListPane>}
      <Main>{children}</Main>
    </Root>
  )
}
