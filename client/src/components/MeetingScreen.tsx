import React, { useEffect, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import Badge from '@mui/material/Badge'
import Popover from '@mui/material/Popover'

import {
  EndCallIcon,
  MicOffIcon,
  OfficeChatIcon,
  PersonJoinedIcon,
  ShareScreenIcon,
  SmileIcon,
  StopSharingIcon,
  WhiteboardIcon,
} from '../icons'
import { useAppDispatch, useAppSelector } from '../hooks'
import { setFocused, setShowChat } from '../stores/ChatStore'
import { MeetingMember, setBoardOpen } from '../stores/MeetingStore'
import { addToast } from '../stores/ToastStore'
import { Event, phaserEvents } from '../events/EventCenter'
import { avatarColor, initials, SIDEWAYS } from '../theme/workspace'
import { sanitizeId } from '../util'
import { copyInvite, meetingTitle, react, REACTIONS } from '../utils/office'
import { gameScene, usePeople } from '../utils/people'
import Chat from './Chat'
import { Reactions } from './ControlBar'
import DeviceButton from './DeviceButton'
import Video from './Video'

const REACTION_SHOWN_MS = 4000
const CAN_SHARE = !!navigator.mediaDevices?.getDisplayMedia

const pop = keyframes`
  from { transform: translateY(24px) scale(0.5); opacity: 0; }
`

const Screen = styled.section`
  position: fixed;
  inset: 0;
  z-index: 600;
  display: grid;
  grid-template: 'stage chat' minmax(0, 1fr) 'bar bar' auto / minmax(0, 1fr) auto;
  gap: 12px;
  padding: 16px;
  background: #0f0f10;
  color: #fafafa;
  font-size: 14px;

  > .stage {
    grid-area: stage;
    display: flex;
    gap: 12px;
    min-height: 0;
  }

  /* Someone's screen or the whiteboard, with the people beside it. */
  .shown {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 12px;
    grid-auto-rows: minmax(0, 1fr);
  }

  .people {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 12px;
    grid-auto-rows: minmax(0, 1fr);
    grid-template-columns: repeat(var(--across), minmax(0, 1fr));
  }

  .people.one {
    width: 100%;
    max-width: 960px;
    max-height: 640px;
    margin: auto;
    height: 100%;
  }

  .people.beside {
    flex: 0 0 220px;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: 148px;
    align-content: start;
    overflow-y: auto;
  }

  iframe {
    width: 100%;
    height: 100%;
    border: none;
    border-radius: 18px;
    background: #ffffff;
  }

  /* The chat sets its own place in the office. Here it fills this column. */
  > .chat {
    grid-area: chat;
    position: relative;
    width: 340px;
  }

  > .chat > div {
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    max-width: none;
    max-height: none;

    > div {
      margin: 0;
    }
  }

  @media (max-width: 760px) {
    grid-template: 'stage' minmax(0, 1fr) 'bar' auto / minmax(0, 1fr);
    padding: 8px 8px max(8px, env(safe-area-inset-bottom));
    gap: 8px;

    > .stage {
      flex-direction: column;
      gap: 8px;
    }

    .people {
      gap: 8px;
      grid-template-columns: repeat(var(--across-phone), minmax(0, 1fr));
    }

    .people.one {
      max-height: none;
    }

    .people.beside {
      flex: 0 0 108px;
      grid-template-columns: none;
      grid-auto-flow: column;
      grid-auto-columns: 132px;
      grid-auto-rows: 108px;
      overflow: auto hidden;
    }

    /* Over the people, so there is room to read and type. */
    > .chat {
      grid-area: stage;
      z-index: 1;
      width: auto;
    }
  }

  /* People sit side by side, and beside what is being shared. */
  @media ${SIDEWAYS} {
    padding: 8px;
    gap: 8px;

    > .stage {
      flex-direction: row;
      gap: 8px;
    }

    .people {
      gap: 8px;
      grid-template-columns: repeat(var(--across), minmax(0, 1fr));
    }

    .people.beside {
      flex: 0 0 140px;
      grid-template-columns: minmax(0, 1fr);
      grid-auto-flow: row;
      grid-auto-rows: 96px;
      overflow: hidden auto;
    }
  }
`

const TileBox = styled.figure<{ $small: boolean }>`
  position: relative;
  min-width: 0;
  min-height: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  overflow: hidden;
  border-radius: ${(p) => (p.$small ? 12 : 18)}px;
  background: #1f1f21;

  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  video.screen {
    object-fit: contain;
  }

  /* Like a mirror. Others see it the right way round. */
  video.mirror {
    transform: scaleX(-1);
  }

  .face {
    display: grid;
    place-items: center;
    width: ${(p) => (p.$small ? 52 : 112)}px;
    height: ${(p) => (p.$small ? 52 : 112)}px;
    border-radius: ${(p) => (p.$small ? 14 : 28)}px;
    color: #ffffff;
    font-size: ${(p) => (p.$small ? 19 : 40)}px;
    font-weight: 650;
  }

  .note {
    margin: 0;
    color: #b0b0b5;
  }

  figcaption,
  .muted {
    position: absolute;
    display: flex;
    align-items: center;
    border-radius: 9px;
    background: rgba(15, 15, 16, 0.72);
  }

  figcaption {
    left: 10px;
    bottom: 10px;
    box-sizing: border-box;
    max-width: calc(100% - 20px);
    padding: 4px 10px;
    font-size: 13px;
    font-weight: 600;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .muted {
    top: 10px;
    right: 10px;
    padding: 6px;
    color: #f87171;
  }

  .reaction {
    position: absolute;
    bottom: 44px;
    font-size: ${(p) => (p.$small ? 36 : 64)}px;
    line-height: 1;
    animation: ${pop} 0.25s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .reaction {
      animation: none;
    }
  }
`

const Bar = styled.div`
  grid-area: bar;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;

  .about {
    display: flex;
    gap: 10px;
    min-width: 0;
    padding-left: 4px;
    white-space: nowrap;
  }

  .about time {
    color: #b0b0b5;
    font-variant-numeric: tabular-nums;
  }

  .about b {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
  }

  .tools,
  .side {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .side {
    justify-self: end;
  }

  .divider {
    width: 1px;
    height: 24px;
    margin: 0 4px;
    background: rgba(255, 255, 255, 0.14);
  }

  @media (max-width: 1000px) {
    .words {
      display: none;
    }
  }

  @media (max-width: 760px) {
    grid-template-columns: 1fr auto;
    gap: 8px;

    .tools {
      grid-row: 2;
      grid-column: 1 / -1;
      justify-content: space-between;
    }

    .divider,
    .choose-device {
      display: none !important;
    }
  }

  /* One row, to leave the height for the people. */
  @media ${SIDEWAYS} {
    grid-template-columns: 1fr auto 1fr;

    .tools {
      grid-row: auto;
      grid-column: auto;
    }
  }
`

const Tool = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex: none;
  min-width: 48px;
  height: 44px;
  padding: 0 12px;
  border: none;
  border-radius: 14px;
  background: #1f1f21;
  color: #fafafa;
  font: inherit;
  font-weight: 600;
  cursor: pointer;

  &:hover,
  &[aria-expanded='true'],
  &[aria-pressed='true'] {
    background: #3a3a3d;
  }

  &.leave {
    padding: 0 16px;
    background: #d92d20;
  }

  &.leave:hover {
    background: #b42318;
  }

  &:focus-visible {
    outline: 2px solid #fafafa;
    outline-offset: 2px;
  }

  /* All of them fit beside each other on a narrow phone. */
  @media (max-width: 760px) {
    min-width: 42px;
    padding: 0 9px;

    &.leave {
      gap: 6px;
      padding: 0 12px;
    }
  }
`

interface TileProps {
  name: string
  me?: boolean
  has: MeetingMember
  stream?: MediaStream
  note?: string
  reaction?: string
  small?: boolean
}

// One person. Their sound comes from the call itself, so the picture here is silent.
function Tile({ name, me = false, has, stream, note, reaction, small = false }: TileProps) {
  return (
    <TileBox $small={small}>
      {stream && (has.camera || has.screen) ? (
        <Video srcObject={stream} className={has.screen ? 'screen' : me ? 'mirror' : ''} autoPlay playsInline muted />
      ) : (
        <span className="face" style={{ background: avatarColor(name) }} aria-hidden="true">
          {initials(name)}
        </span>
      )}
      {note && <p className="note" role="status">{note}</p>}
      {reaction && <span className="reaction">{reaction}</span>}
      {!has.mic && (
        <span className="muted" role="img" aria-label="Microphone off" title="Microphone off">
          <MicOffIcon sx={{ fontSize: 18 }} />
        </span>
      )}
      <figcaption>
        <span>{(me ? 'You' : name) + (has.screen ? (me ? ' are sharing your screen' : ' is sharing') : '')}</span>
      </figcaption>
    </TileBox>
  )
}

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const s = Math.max(0, Math.floor((now - since) / 1000))
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  if (!parts[0]) parts.shift()
  return <time>{parts.map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':')}</time>
}

// The meeting you are in. It covers the office, and your avatar waits in the room.
export default function MeetingScreen() {
  const dispatch = useAppDispatch()
  const { meetings, myId, boardOpen, sharing, streams, room } = useAppSelector((s) => s.meeting)
  const { micOn, cameraOn } = useAppSelector((s) => s.user)
  const showChat = useAppSelector((s) => s.chat.showChat)
  const chatUnread = useAppSelector((s) => s.chat.unreadCount)
  const people = usePeople()
  const [reactAt, setReactAt] = useState<HTMLElement | null>(null)
  const [reactions, setReactions] = useState<Record<string, { emoji: string; at: number }>>({})
  const [opened] = useState(Date.now)

  useEffect(() => {
    gameScene().setInMeeting(true)
    return () => gameScene().setInMeeting(false)
  }, [])

  // Reactions are office chat messages of one emoji.
  useEffect(() => {
    const onSaid = (id: string, content: string) => {
      if (!REACTIONS.some((r) => r.emoji === content)) return
      const at = Date.now()
      setReactions((all) => ({ ...all, [id]: { emoji: content, at } }))
      setTimeout(() => setReactions(({ [id]: last, ...rest }) => (last && last.at !== at ? { ...rest, [id]: last } : rest)), REACTION_SHOWN_MS)
    }
    phaserEvents.on(Event.UPDATE_DIALOG_BUBBLE, onSaid)
    return () => {
      phaserEvents.off(Event.UPDATE_DIALOG_BUBBLE, onSaid)
    }
  }, [])

  const { network, myPlayer } = gameScene()
  const webRTC = network.webRTC
  const meeting = meetings?.[room!.id]
  const title = meetingTitle(room!.label)
  const showError = (message: string | null) => {
    if (message) dispatch(addToast({ type: 'info', message }))
  }

  const others = Object.entries(meeting?.members ?? {}).filter(([id]) => id !== myId)
  const boardUsers = others.filter(([, has]) => has.board).map(([id]) => people.find((p) => p.id === id)?.name ?? 'Someone')
  const tiles: (TileProps & { id: string })[] = [
    {
      id: myId,
      name: myPlayer.playerName.text || 'You',
      me: true,
      has: { mic: micOn, camera: cameraOn, screen: sharing, board: boardOpen },
      stream: webRTC?.stream,
      note: others.length ? undefined : 'Waiting for others to join',
    },
    ...others.map(([id, has]) => {
      const person = people.find((p) => p.id === id)
      const stream = person && streams[sanitizeId(person.userId)]
      return { id, name: person?.name ?? 'Someone', has, stream, note: stream ? undefined : 'Connecting…' }
    }),
  ].map((t) => ({ ...t, reaction: reactions[t.id]?.emoji }))

  const screens = tiles.filter((t) => t.has.screen)
  const shown = boardOpen || screens.length > 0
  const inGrid = shown ? tiles.filter((t) => !t.has.screen) : tiles
  const across = Math.ceil(Math.sqrt(tiles.length))

  const toggleBoard = () => {
    dispatch(setBoardOpen(!boardOpen))
    network.shareMeetingState()
  }
  const toggleSharing = async () => showError((await (sharing ? webRTC?.stopScreen() : webRTC?.shareScreen())) ?? null)
  const toggleChat = () => {
    dispatch(setShowChat(!showChat))
    if (!showChat) dispatch(setFocused(true))
  }
  const boardLabel = boardOpen ? 'Close whiteboard' : boardUsers.length ? `Open whiteboard (${boardUsers.join(', ')} ${boardUsers.length === 1 ? 'is' : 'are'} on it)` : 'Open whiteboard'

  return (
    <Screen aria-label={title}>
      <div className="stage">
        {shown && (
          <div className="shown">
            {boardOpen && meeting && <iframe title="Whiteboard" src={`https://wbo.ophir.dev/boards/sky-office-${meeting.boardId}`} />}
            {screens.map((t) => <Tile key={t.id} {...t} />)}
          </div>
        )}
        {inGrid.length > 0 && (
          <div
            className={`people${shown ? ' beside' : tiles.length === 1 ? ' one' : ''}`}
            style={{ '--across': across, '--across-phone': tiles.length > 3 ? 2 : 1 } as React.CSSProperties}
          >
            {inGrid.map((t) => <Tile key={t.id} {...t} small={shown} note={shown ? undefined : t.note} />)}
          </div>
        )}
      </div>

      {showChat && <div className="chat"><Chat /></div>}

      <Bar>
        <div className="about">
          <Timer since={meeting?.startedAt ?? opened} />
          <b>{title}</b>
        </div>
        <div className="tools" role="toolbar" aria-label="Meeting controls">
          <DeviceButton kind="mic" on={micOn} webRTC={webRTC} onError={showError} />
          <DeviceButton kind="camera" on={cameraOn} webRTC={webRTC} onError={showError} />
          {CAN_SHARE && (
            <Tool type="button" aria-label={sharing ? 'Stop sharing' : 'Share screen'} title={sharing ? 'Stop sharing' : 'Share screen'} aria-pressed={sharing} onClick={toggleSharing}>
              {sharing ? <StopSharingIcon /> : <ShareScreenIcon />}
            </Tool>
          )}
          <Tool type="button" aria-label={boardLabel} title={boardLabel} aria-pressed={boardOpen} onClick={toggleBoard}>
            <Badge variant="dot" color="info" invisible={boardOpen || boardUsers.length === 0}>
              <WhiteboardIcon />
            </Badge>
          </Tool>
          <Tool type="button" aria-label="React" title="React" aria-haspopup aria-expanded={reactAt !== null} onClick={(e) => setReactAt(e.currentTarget)}>
            <SmileIcon />
          </Tool>
          <span className="divider" />
          <Tool type="button" className="leave" onClick={() => network.leaveMeeting()}>
            <EndCallIcon weight="fill" />
            Leave
          </Tool>
        </div>
        <div className="side">
          <Tool type="button" aria-label={showChat ? 'Close office chat' : 'Open office chat'} title={showChat ? 'Close office chat' : 'Open office chat'} aria-pressed={showChat} onClick={toggleChat}>
            <Badge badgeContent={chatUnread} color="error" max={99}>
              <OfficeChatIcon />
            </Badge>
          </Tool>
          <Tool type="button" aria-label="Copy invite link" title="Copy invite link" onClick={copyInvite}>
            <PersonJoinedIcon />
            <span className="words">Invite</span>
          </Tool>
        </div>
      </Bar>

      <Popover
        anchorEl={reactAt}
        open={reactAt !== null}
        onClose={() => setReactAt(null)}
        anchorOrigin={{ vertical: -14, horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Reactions>
          {REACTIONS.map(({ emoji, name }) => (
            <button key={name} type="button" aria-label={name} title={name} onClick={() => { setReactAt(null); react(emoji) }}>
              {emoji}
            </button>
          ))}
        </Reactions>
      </Popover>
    </Screen>
  )
}
