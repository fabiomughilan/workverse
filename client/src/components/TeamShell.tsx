import React, { ReactNode, useState } from 'react'
import styled, { css } from 'styled-components'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import useMediaQuery from '@mui/material/useMediaQuery'
import {
  BellIcon,
  CalendarIcon,
  DownIcon,
  HomeIcon,
  MessagesIcon,
  OfficeIcon,
  SignOutIcon,
  SwitchIcon,
  TeamIcon,
} from '../icons'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppSelector } from '../hooks'
import { Face, PHONE, SIDEWAYS, UPRIGHT, workspaceText, ws } from '../theme/workspace'

export type ShellSection = 'home' | 'chat' | 'team' | 'meetings' | 'office'

const SECTIONS: { id: ShellSection; label: string; Icon: typeof HomeIcon }[] = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'office', label: 'Office', Icon: OfficeIcon },
  { id: 'chat', label: 'Chat', Icon: MessagesIcon },
  { id: 'meetings', label: 'Meetings', Icon: CalendarIcon },
  { id: 'team', label: 'Team', Icon: TeamIcon },
]

const Root = styled.div<{ $bar: boolean }>`
  ${workspaceText}
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  background: ${ws.frame};

  @media ${UPRIGHT} {
    --bar-room: ${(p) => (p.$bar ? 'calc(60px + max(14px, env(safe-area-inset-bottom)))' : '0px')};
  }
`

// Still there for screen readers.
const hiddenLabel = css`
  .label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`

const Side = styled.nav<{ $wideOnly: boolean }>`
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

  /* Floats over the page, with icons only. */
  @media ${UPRIGHT} {
    display: ${(p) => (p.$wideOnly ? 'none' : 'flex')};
    position: absolute;
    right: 16px;
    bottom: max(14px, env(safe-area-inset-bottom));
    left: 16px;
    z-index: 1;
    flex-direction: row;
    gap: 2px;
    width: auto;
    max-width: 440px;
    margin: 0 auto;
    padding: 6px;
    overflow: visible;
    border-radius: 999px;
    background: ${ws.frame};
    box-shadow: 0 6px 20px rgb(18 38 43 / 0.35);

    .brand {
      display: none;
    }

    .item {
      flex: 1;
      min-width: 0;
    }

    .icon {
      width: 100%;
      height: 48px;
      border-radius: 999px;
    }

    .icon > svg {
      width: 26px;
      height: 26px;
    }

    .count {
      top: 3px;
      right: calc(50% - 24px);
    }

    ${hiddenLabel}
  }

  /* Beside the page, where there is room, with icons only so that all of them fit. */
  @media ${SIDEWAYS} {
    display: ${(p) => (p.$wideOnly ? 'none' : 'flex')};
    justify-content: space-evenly;
    gap: 0;
    width: 64px;
    padding: 4px;
    overflow-y: auto;

    .brand {
      display: block;
      margin: 0;
      padding: 2px;
    }

    .brand img {
      width: 36px;
      height: 36px;
    }

    .icon {
      height: clamp(36px, 14.5vh, 44px);
    }

    ${hiddenLabel}
  }

  @media (prefers-reduced-motion: reduce) {
    .icon {
      transition: none;
    }
  }
`

// A phone has no sidebar, so on Home your own face opens the team menu. It scrolls with the page.
const Me = styled.button`
  position: absolute;
  top: 14px;
  right: 14px;
  padding: 2px;
  border: 0;
  border-radius: 50%;
  background: none;
  cursor: pointer;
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

  @media ${UPRIGHT} {
    margin: 0;
    border-radius: 14px 14px 0 0;
  }

  @media ${SIDEWAYS} {
    margin: 0;
    border-radius: 14px 0 0 14px;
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
  position: relative;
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
    padding: 22px 16px calc(28px + var(--bar-room, 0px));

    h1 {
      margin-bottom: 16px;
      font-size: 32px;
    }
  }

  @media ${SIDEWAYS} {
    padding: 18px 20px 24px;

    h1 {
      margin-bottom: 14px;
      font-size: 30px;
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
  // A phone has no room for both this and the meeting's own buttons.
  const inMeeting = useAppSelector((s) => s.meeting.room !== null)
  const meetingOnScreen = inMeeting && section === 'office'
  const myName = useAppSelector((s) => s.user.savedProfile?.name ?? '')
  const upright = useMediaQuery(UPRIGHT)
  const phoneHome = upright && section === 'home'
  const alertState = useAppSelector((s) => s.alert.state)
  const changeAlerts = () => {
    const { alerts } = (phaserGame.scene.keys.bootstrap as Bootstrap).network
    if (alertState === 'on') alerts.turnOff()
    else if (alertState === 'blocked') alerts.explainBlocked()
    else if (alertState === 'home-screen') alerts.explainHomeScreen()
    else alerts.turnOn()
  }
  const [teamMenu, setTeamMenu] = useState<HTMLElement | null>(null)
  // Closes the menu, then does what was picked.
  const pick = (action: () => void) => () => {
    setTeamMenu(null)
    action()
  }

  const menuButton = {
    type: 'button',
    'aria-label': `Team menu, ${teamName}`,
    'aria-haspopup': 'menu',
    'aria-expanded': !!teamMenu,
    onClick: (e: React.MouseEvent<HTMLElement>) => setTeamMenu(e.currentTarget),
  } as const

  return (
    <Root $bar={!meetingOnScreen}>
      <Side aria-label="Workspace" $wideOnly={meetingOnScreen}>
        <button {...menuButton} className="brand" title={teamName}>
          <img src="/logo-mark.svg" alt="" />
          <DownIcon />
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
              <s.Icon weight={s.id === section ? 'fill' : 'regular'} />
              {s.id === 'chat' && unread > 0 && (
                <span className="count">
                  {unread > 99 ? '99+' : unread}
                  <Unseen> unread</Unseen>
                </span>
              )}
            </span>
            <span className="label">{s.label}</span>
          </button>
        ))}
      </Side>

      <Menu
        anchorEl={teamMenu}
        open={!!teamMenu}
        onClose={() => setTeamMenu(null)}
        anchorOrigin={phoneHome ? { vertical: 'bottom', horizontal: 'right' } : { vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: phoneHome ? 'right' : -8 }}
      >
        <TeamName role="presentation">{teamName}</TeamName>
        <Divider />
        {alertState !== 'none' && (
          <MenuItem onClick={pick(changeAlerts)}>
            <ListItemIcon>
              <BellIcon weight={alertState === 'on' ? 'fill' : 'regular'} fontSize="small" />
            </ListItemIcon>
            {alertState === 'on' ? 'Turn off alerts here' : 'Turn on alerts here'}
          </MenuItem>
        )}
        <MenuItem onClick={pick(onSwitchTeam)}>
          <ListItemIcon>
            <SwitchIcon fontSize="small" />
          </ListItemIcon>
          Switch team
        </MenuItem>
        <MenuItem onClick={pick(onSignOut)}>
          <ListItemIcon>
            <SignOutIcon fontSize="small" />
          </ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>

      <Sheet>
        {list !== undefined && <ListPane>{list}</ListPane>}
        <Main>
          {phoneHome && (
            <Me {...menuButton}>
              <Face name={myName || teamName} />
            </Me>
          )}
          {children}
        </Main>
      </Sheet>
    </Root>
  )
}
