import React, { ReactNode, useState } from 'react'
import styled from 'styled-components'
import Badge from '@mui/material/Badge'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Popover from '@mui/material/Popover'
import CallEndIcon from '@mui/icons-material/CallEnd'
import ChatIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import CloseIcon from '@mui/icons-material/Close'
import DeskIcon from '@mui/icons-material/DeskOutlined'
import GiveUpDeskIcon from '@mui/icons-material/RemoveCircleOutlined'
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined'
import ForumIcon from '@mui/icons-material/ForumOutlined'
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined'
import InfoIcon from '@mui/icons-material/InfoOutlined'
import LightModeIcon from '@mui/icons-material/LightModeOutlined'
import LinkIcon from '@mui/icons-material/Link'
import MoreIcon from '@mui/icons-material/MoreHorizOutlined'
import PersonSearchIcon from '@mui/icons-material/PersonSearchOutlined'
import SmileIcon from '@mui/icons-material/SentimentSatisfiedAltOutlined'
import VideogameAssetIcon from '@mui/icons-material/VideogameAssetOutlined'

import { BackgroundMode } from '../../../types/BackgroundMode'
import { PlayerStatus, STATUS_CONFIG } from '../../../types/PlayerStatus'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppDispatch, useAppSelector } from '../hooks'
import { phaserEvents, Event } from '../events/EventCenter'
import { setFocused, setShowChat } from '../stores/ChatStore'
import { setMessagesOpen } from '../stores/MessagesStore'
import { addToast } from '../stores/ToastStore'
import { setShowJoystick, toggleBackgroundMode } from '../stores/UserStore'
import { getAvatarString } from '../util'
import { gameScene, useGameKeysOff } from '../utils/people'
import { NO_NOTE, noteLabel } from '../utils/status'
import CharacterPicker, { characters } from './CharacterPicker'
import DeviceButton from './DeviceButton'
import StatusDialog from './StatusDialog'

const REACTIONS = [
  { emoji: '👋', name: 'Wave' },
  { emoji: '👍', name: 'Thumbs up' },
  { emoji: '❤️', name: 'Heart' },
  { emoji: '😂', name: 'Laugh' },
  { emoji: '🎉', name: 'Celebrate' },
  { emoji: '👏', name: 'Clap' },
]

const Dock = styled.div`
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: calc(100% - 16px);
  /* The frame is as wide as an open panel, so clicks beside the bar go through it to the office. */
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`

const Bar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  border-radius: 20px;
  background: #1c1c1e;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 24px rgba(0, 0, 0, 0.28);

  .divider {
    width: 1px;
    height: 24px;
    margin: 0 2px;
    background: rgba(255, 255, 255, 0.14);
  }

  /* Phones: these are in the More menu, and tapping the mic or camera still turns it on and off. */
  @media (max-width: 760px) {
    gap: 4px;
    padding: 6px;

    .divider,
    .wide-only,
    .choose-device {
      display: none !important;
    }
  }
`

const Round = styled.button`
  position: relative;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 14px;
  background: transparent;
  color: #fafafa;
  cursor: pointer;
  transition: background 0.15s;

  &:hover,
  &[aria-expanded='true'],
  &[aria-pressed='true'] {
    background: #333336;
  }

  &:focus-visible {
    outline: 2px solid #fafafa;
    outline-offset: 2px;
  }

  &.cut {
    width: 52px;
    background: #d92d20;
  }

  &.cut:hover {
    background: #b42318;
  }

  @media (max-width: 760px) {
    &.cut {
      width: 44px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

const Me = styled(Round)`
  &,
  &:hover,
  &[aria-expanded='true'] {
    background: #ffe27a;
  }

  color: #4a3a00;
  font: inherit;
  font-size: 17px;
  font-weight: 700;

  /* The head of the character. */
  .face {
    width: 44px;
    height: 44px;
    border-radius: 14px;
    overflow: hidden;
  }

  .face img {
    display: block;
    width: 48px;
    height: 72px;
    margin: -8px 0 0 -2px;
    image-rendering: pixelated;
  }

  .dot {
    position: absolute;
    right: -3px;
    bottom: -3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 3px solid #1c1c1e;
  }
`

const Reactions = styled.div`
  display: flex;
  gap: 2px;
  padding: 6px;

  button {
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 10px;
    background: transparent;
    font-size: 24px;
    line-height: 1;
    cursor: pointer;
  }

  button:hover {
    background: rgba(127, 127, 127, 0.2);
  }

  button:focus-visible {
    outline: 2px solid #2563eb;
  }
`

const Looks = styled.div`
  box-sizing: border-box;
  width: 340px;
  max-width: 100%;
  padding: 16px;

  h3 {
    margin: 0 0 12px;
    font-size: 14px;
    font-weight: 600;
  }
`

const InfoPanel = styled.section`
  position: relative;
  box-sizing: border-box;
  width: 380px;
  max-width: 100%;
  max-height: 50vh;
  overflow-y: auto;
  padding: 20px;
  border-radius: 16px;
  background: #1c1c1e;
  color: #fafafa;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 24px rgba(0, 0, 0, 0.28);
  font-size: 14px;
  line-height: 1.5;

  h3 {
    margin: 0 40px 12px 0;
    font-size: 16px;
    overflow-wrap: anywhere;
  }

  p {
    margin: 4px 0 0;
    color: #c4c4c8;
    overflow-wrap: anywhere;
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 16px;
    margin: 0;
  }

  dt {
    font-weight: 600;
  }

  dd {
    margin: 0;
    color: #c4c4c8;
  }

  .close {
    position: absolute;
    top: 8px;
    right: 8px;
  }
`

const StatusDot = styled.span<{ $color: string }>`
  width: 10px;
  height: 10px;
  margin-right: 10px;
  border-radius: 50%;
  background: ${(p) => p.$color};
`

const MenuHeading = styled.li`
  padding: 6px 16px 10px;
  max-width: 240px;
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;

  small {
    display: block;
    font-weight: 400;
    opacity: 0.7;
  }
`

const CONTROLS = [
  ['W A S D, arrows', 'Move'],
  ['Click', 'Walk to a spot, or sit down on a seat'],
  ['E', 'Sit down when you are next to a seat, and stand up'],
  ['R', 'Use a computer or whiteboard'],
  ['T', 'Call someone nearby'],
  ['Ctrl+K', 'Find someone and walk to them'],
  ['+ and -, or scroll', 'Zoom in and out'],
  ['Enter', 'Open office chat'],
  ['Esc', 'Close office chat'],
]

// Menus open upwards from the bar.
const ABOVE = {
  anchorOrigin: { vertical: -14, horizontal: 'center' },
  transformOrigin: { vertical: 'bottom', horizontal: 'center' },
} as const

type OpenMenu = { name: 'status' | 'character' | 'reactions' | 'more'; anchor: HTMLElement } | null

// The one bar of controls at the bottom of the office. While a screen share or whiteboard fills
// the office, only the call controls stay.
export default function ControlBar({ callOnly = false }: { callOnly?: boolean }) {
  const dispatch = useAppDispatch()
  const user = useAppSelector((s) => s.user)
  const room = useAppSelector((s) => s.room)
  const showChat = useAppSelector((s) => s.chat.showChat)
  const chatUnread = useAppSelector((s) => s.chat.unreadCount)
  const messagesOpen = useAppSelector((s) => s.messages.open)
  const messagesUnread = useAppSelector((s) =>
    Object.values(s.messages.conversations).reduce((sum, c) => sum + c.unread, 0)
  )
  const myDesk = useAppSelector((s) => s.desk.myDesk)
  const hasDeskHere = useAppSelector((s) => s.desk.here.includes(s.desk.myDesk ?? ''))
  const [menu, setMenu] = useState<OpenMenu>(null)
  const [panel, setPanel] = useState<'room' | 'controls' | null>(null)
  const [editingStatus, setEditingStatus] = useState(false)
  // Arrow keys move between the characters, so they must not move the avatar.
  useGameKeysOff(menu?.name === 'character')

  if (!user.loggedIn) return null

  const webRTC = (phaserGame.scene.keys.bootstrap as Bootstrap).network.webRTC
  const name = user.savedProfile?.name || gameScene().myPlayer.playerName.text || 'You'
  const status = STATUS_CONFIG[user.myStatus]
  const character = characters.find((c) => c.key === user.myCharacter)
  const statusText = noteLabel(user.myStatusNote) || status.label

  const anchorFor = (wanted: NonNullable<OpenMenu>['name']) => (menu?.name === wanted ? menu.anchor : null)
  const opener = (wanted: NonNullable<OpenMenu>['name']) => ({
    'aria-haspopup': true,
    'aria-expanded': menu?.name === wanted,
    onClick: (e: React.MouseEvent<HTMLElement>) => setMenu({ name: wanted, anchor: e.currentTarget }),
  })
  // Closes the menu, then does what was picked.
  const pick = (action: () => void) => () => {
    setMenu(null)
    action()
  }

  const changeCharacter = (key: string) => {
    const game = gameScene()
    game.myPlayer.setPlayerTexture(key)
    game.network.saveProfile(name, key)
  }

  const react = (emoji: string) => {
    const game = gameScene()
    game.network.addChatMessage(emoji)
    game.myPlayer.updateDialogBubble(emoji)
  }

  const toggleChat = () => {
    dispatch(setShowChat(!showChat))
    if (!showChat) dispatch(setFocused(true))
  }

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?room=${room.roomId}`)
      dispatch(addToast({ type: 'info', message: 'Invite link copied' }))
    } catch {
      dispatch(addToast({ type: 'info', message: 'Could not copy the link. Allow clipboard access and try again.' }))
    }
  }

  const findPeople = () => phaserEvents.emit(Event.OPEN_PEOPLE_SEARCH)
  const goToDesk = () => gameScene().walkToMyDesk()
  const toggleMessages = () => dispatch(setMessagesOpen(!messagesOpen))
  const showDeviceError = (message: string | null) => {
    if (message) dispatch(addToast({ type: 'info', message }))
  }

  const moreItem = (icon: ReactNode, label: string, action: () => void, narrowOnly = false) => (
    <MenuItem onClick={pick(action)} sx={{ fontSize: 14, ...(narrowOnly && { '@media (min-width: 761px)': { display: 'none' } }) }}>
      <ListItemIcon>{icon}</ListItemIcon>
      {label}
    </MenuItem>
  )

  const devices = (
    <>
      <DeviceButton kind="mic" on={user.micOn} webRTC={webRTC} onError={showDeviceError} />
      <DeviceButton kind="camera" on={user.cameraOn} webRTC={webRTC} onError={showDeviceError} />
    </>
  )
  const cut = user.inCall && (
    <Round type="button" className="cut" aria-label="Cut call" title="Cut call" onClick={() => webRTC?.hangUpAll()}>
      <CallEndIcon />
    </Round>
  )

  // A clicked button lets go of the keyboard, so Enter and Space go back to the game.
  const releaseFocus = (e: React.MouseEvent) => {
    if (e.detail > 0) (e.target as HTMLElement).closest('button')?.blur()
  }

  if (callOnly) {
    return (
      <Dock>
        <Bar role="toolbar" aria-label="Call controls" onClick={releaseFocus}>
          {devices}
          {cut}
        </Bar>
      </Dock>
    )
  }

  return (
    <Dock>
      {panel && (
        <InfoPanel aria-label={panel === 'room' ? 'Room info' : 'Controls'}>
          <Round type="button" className="close" aria-label="Close" onClick={() => setPanel(null)}>
            <CloseIcon fontSize="small" />
          </Round>
          {panel === 'room' ? (
            <>
              <h3>{room.roomName}</h3>
              {room.roomDescription && <p>{room.roomDescription}</p>}
              <p>Room ID: {room.roomId}</p>
            </>
          ) : (
            <>
              <h3>Controls</h3>
              <dl>
                {CONTROLS.map(([key, what]) => (
                  <React.Fragment key={key}>
                    <dt>{key}</dt>
                    <dd>{what}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </>
          )}
        </InfoPanel>
      )}

      <Bar role="toolbar" aria-label="Office controls" onClick={releaseFocus}>
        <Me
          type="button"
          aria-label={`Your status: ${statusText}`}
          title={`${name} · ${statusText}`}
          {...opener('status')}
        >
          {character ? (
            <span className="face">
              <img src={character.img} alt="" />
            </span>
          ) : (
            getAvatarString(name).toUpperCase()
          )}
          <span className="dot" style={{ background: status.color }} />
        </Me>
        {devices}
        <Round type="button" aria-label="React" title="React" {...opener('reactions')}>
          <SmileIcon />
        </Round>
        <span className="divider" />
        {hasDeskHere && (
          <Round type="button" className="wide-only" aria-label="Go to my desk" title="Go to my desk" onClick={goToDesk}>
            <DeskIcon />
          </Round>
        )}
        <Round type="button" className="wide-only" aria-label="Find people" title="Find people (Ctrl+K)" onClick={findPeople}>
          <PersonSearchIcon />
        </Round>
        <Round
          type="button"
          aria-label={showChat ? 'Close office chat' : 'Open office chat'}
          title={showChat ? 'Close office chat (Esc)' : 'Open office chat (Enter)'}
          aria-pressed={showChat}
          onClick={toggleChat}
        >
          <Badge badgeContent={chatUnread} color="error" max={99}>
            <ChatIcon />
          </Badge>
        </Round>
        <Round
          type="button"
          className="wide-only"
          aria-label={messagesOpen ? 'Close messages' : 'Open messages'}
          title={messagesOpen ? 'Close messages' : 'Messages'}
          aria-pressed={messagesOpen}
          onClick={toggleMessages}
        >
          <Badge badgeContent={messagesUnread} color="error" max={99}>
            <ForumIcon />
          </Badge>
        </Round>
        <Round type="button" aria-label="More" title="More" {...opener('more')}>
          <MoreIcon />
        </Round>
        {cut}
      </Bar>

      <Menu anchorEl={anchorFor('status')} open={menu?.name === 'status'} onClose={() => setMenu(null)} {...ABOVE}>
        <MenuHeading role="presentation">
          {name}
          <small>{[user.myJobTitle, statusText].filter(Boolean).join(' · ')}</small>
        </MenuHeading>
        {Object.values(PlayerStatus).map((value) => (
          <MenuItem
            key={value}
            selected={value === user.myStatus}
            onClick={pick(() => gameScene().network.chooseStatus({ status: value, note: NO_NOTE }))}
            sx={{ fontSize: 14 }}
          >
            <StatusDot $color={STATUS_CONFIG[value].color} />
            {STATUS_CONFIG[value].label}
          </MenuItem>
        ))}
        <Divider />
        <MenuItem onClick={pick(() => setEditingStatus(true))} sx={{ fontSize: 14 }}>
          Add a note and end time…
        </MenuItem>
        <MenuItem onClick={() => menu && setMenu({ name: 'character', anchor: menu.anchor })} sx={{ fontSize: 14 }}>
          Change character…
        </MenuItem>
      </Menu>

      <Popover anchorEl={anchorFor('character')} open={menu?.name === 'character'} onClose={() => setMenu(null)} {...ABOVE}>
        <Looks role="radiogroup" aria-labelledby="character-heading">
          <h3 id="character-heading">Choose your character</h3>
          <CharacterPicker value={user.myCharacter} onPick={changeCharacter} />
        </Looks>
      </Popover>

      <Popover anchorEl={anchorFor('reactions')} open={menu?.name === 'reactions'} onClose={() => setMenu(null)} {...ABOVE}>
        <Reactions>
          {REACTIONS.map(({ emoji, name: label }) => (
            <button key={label} type="button" aria-label={label} title={label} onClick={pick(() => react(emoji))}>
              {emoji}
            </button>
          ))}
        </Reactions>
      </Popover>

      <Menu anchorEl={anchorFor('more')} open={menu?.name === 'more'} onClose={() => setMenu(null)} {...ABOVE}>
        {hasDeskHere && moreItem(<DeskIcon fontSize="small" />, 'Go to my desk', goToDesk, true)}
        {moreItem(<PersonSearchIcon fontSize="small" />, 'Find people', findPeople, true)}
        {moreItem(<ForumIcon fontSize="small" />, messagesUnread ? `Messages (${messagesUnread})` : 'Messages', toggleMessages, true)}
        {myDesk && moreItem(<GiveUpDeskIcon fontSize="small" />, 'Give up my desk', () => gameScene().network.claimDesk(null))}
        {moreItem(<LinkIcon fontSize="small" />, 'Copy invite link', copyInvite)}
        {moreItem(<InfoIcon fontSize="small" />, 'Room info', () => setPanel('room'))}
        {moreItem(<HelpIcon fontSize="small" />, 'Controls', () => setPanel('controls'))}
        {moreItem(
          <VideogameAssetIcon fontSize="small" />,
          user.showJoystick ? 'Hide joystick' : 'Show joystick',
          () => dispatch(setShowJoystick(!user.showJoystick))
        )}
        {moreItem(
          user.backgroundMode === BackgroundMode.DAY ? <DarkModeIcon fontSize="small" /> : <LightModeIcon fontSize="small" />,
          user.backgroundMode === BackgroundMode.DAY ? 'Night background' : 'Day background',
          () => dispatch(toggleBackgroundMode())
        )}
      </Menu>

      {editingStatus && <StatusDialog onClose={() => setEditingStatus(false)} />}
    </Dock>
  )
}
