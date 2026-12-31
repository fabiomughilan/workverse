import React, { useState } from 'react'
import styled, { keyframes } from 'styled-components'

import { CameraIcon, CloseIcon } from '../icons'
import { useAppSelector } from '../hooks'
import { meetingTitle } from '../utils/office'
import { gameScene, usePeople } from '../utils/people'

const drop = keyframes`
  from { transform: translateY(-12px); opacity: 0; }
`

const Card = styled.section`
  pointer-events: auto;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 100%;
  padding: 10px 10px 10px 12px;
  border-radius: 16px;
  background: #1c1c1e;
  color: #fafafa;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 24px rgba(0, 0, 0, 0.32);
  font-size: 14px;
  animation: ${drop} 0.2s ease-out;

  .icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 11px;
    background: #333336;
  }

  .words {
    min-width: 0;
    margin-right: 12px;
  }

  h2,
  p {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  h2 {
    font-size: 15px;
    font-weight: 650;
    line-height: 1.35;
  }

  p {
    font-size: 13px;
    color: #b0b0b5;
  }

  button {
    flex: none;
    height: 40px;
    border: none;
    border-radius: 11px;
    font: inherit;
    font-weight: 650;
    cursor: pointer;
  }

  .start {
    padding: 0 18px;
    background: #fafafa;
    color: #141414;
  }

  .start:hover {
    background: #dedee2;
  }

  .hide {
    display: grid;
    place-items: center;
    width: 40px;
    background: transparent;
    color: #b0b0b5;
  }

  .hide:hover {
    background: #333336;
    color: #fafafa;
  }

  button:focus-visible {
    outline: 2px solid #fafafa;
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  @media (max-width: 760px) {
    /* Below the button that opens the people list. */
    margin-top: 48px;
  }
`

// "Sam", "Sam and Priya", "Sam, Priya and 2 others"
function listNames(names: string[]): string {
  if (names.length < 3) return names.join(' and ')
  const more = names.length - 2
  return `${names[0]}, ${names[1]} and ${more} other${more === 1 ? '' : 's'}`
}

// Offered while you stand in a meeting room: start its meeting, or join the one going on.
export default function MeetingCard() {
  const zone = useAppSelector((s) => s.user.currentZone)
  const meetings = useAppSelector((s) => s.meeting.meetings)
  const people = usePeople()
  // Hidden until you walk into another room, or back into this one.
  const [hidden, setHidden] = useState<typeof zone>(null)

  // A server that does not know about meetings yet could not connect anyone.
  if (!zone || !meetings || hidden === zone) return null

  const members = Object.keys(meetings[zone.id]?.members ?? {})
  const names = members.map((id) => people.find((p) => p.id === id)?.name ?? 'Someone')

  const enter = () => {
    const game = gameScene()
    game.stopWalking()
    game.network.enterMeeting(zone)
  }

  return (
    <Card aria-label={meetingTitle(zone.label)}>
      <span className="icon">
        <CameraIcon weight="fill" />
      </span>
      <div className="words">
        <h2>{meetingTitle(zone.label)}</h2>
        <p role="status">{names.length ? `${listNames(names)} ${names.length === 1 ? 'is' : 'are'} in it` : 'Nobody is in it yet'}</p>
      </div>
      <button type="button" className="start" onClick={enter}>
        {names.length ? 'Join' : 'Start'}
      </button>
      <button type="button" className="hide" aria-label="Hide" title="Hide" onClick={() => setHidden(zone)}>
        <CloseIcon fontSize="small" />
      </button>
    </Card>
  )
}
