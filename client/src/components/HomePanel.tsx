import React, { ReactNode, useEffect, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import { PlayerStatus } from '../../../types/PlayerStatus'
import { useAppDispatch, useAppSelector } from '../hooks'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import type { OfficePerson, TeamMember } from '../services/Network'
import { plainText } from '../utils/formatting'
import { Conversation, STARTER_CHANNELS, ensureConversation, roomKey, setActiveConversation } from '../stores/MessagesStore'
import { AddIcon } from '../icons'
import { Face, Panel, PHONE, SIDEWAYS, ws } from '../theme/workspace'
import { Contact, conversationsOfTeam, directMessageInfo, rememberContact } from '../utils/directMessages'
import type { MeetingItem } from '../utils/meetings'
import { formatClock, noteLabel } from '../utils/status'
import { OFFICE_STATUS } from '../utils/teamPeople'
import AlertsCard from './AlertsCard'
import { ShellSection, Unseen } from './TeamShell'

const PEOPLE_EVERY = 15000
const REST_EVERY = 60000
const MAX_CARDS = 8
const MAX_MESSAGES = 5

const Desk = styled.div`
  width: 100%;
  max-width: 1320px;
  padding: 34px 40px 36px;

  h1 {
    margin: 0 0 0 -0.03em;
    font-size: clamp(44px, 4.6vw, 64px);
    font-weight: 800;
    letter-spacing: -0.055em;
    line-height: 1.02;
    overflow-wrap: anywhere;
  }

  h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.25;
  }

  p {
    margin: 0;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .soft {
    color: ${ws.inkSoft};
  }

  .small {
    font-size: 14px;
  }

  .strong {
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    gap: 28px;
    align-items: start;
    margin-top: 28px;
  }

  .people {
    margin-bottom: 30px;
  }

  @media (max-width: 1100px) {
    .columns {
      grid-template-columns: minmax(0, 1fr);
    }

    .columns > :last-child {
      order: -1;
    }
  }

  @media ${PHONE} {
    /* Room at the end for the bar that floats over the page. */
    padding: 20px 16px calc(26px + var(--bar-room, 0px));

    /* Your face, which opens the team menu, sits on the right. */
    h1 {
      padding-right: 52px;
      font-size: 32px;
    }

    h2 {
      font-size: 19px;
    }

    .columns {
      gap: 24px;
      margin-top: 18px;
    }

    .people {
      margin-bottom: 24px;
    }
  }

  @media ${SIDEWAYS} {
    padding: 18px 20px 24px;

    h1 {
      padding-right: 0;
      font-size: 30px;
    }

    .columns {
      gap: 20px;
      margin-top: 14px;
    }
  }
`

const Cards = styled.ul`
  && {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 12px;
    margin: 14px 0 6px;
  }

  /* A row of faces to swipe, up to the edges of the screen. */
  @media ${PHONE} {
    && {
      display: flex;
      gap: 8px;
      margin: 10px -16px 0;
      padding: 4px 16px;
      overflow-x: auto;
      scrollbar-width: none;
    }
  }
`

const Card = styled(Panel).attrs({ as: 'li' })`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-height: 178px;
  padding: 18px 16px 8px;

  .face {
    margin-bottom: 12px;
  }

  .status {
    display: flex;
    align-items: baseline;
    gap: 7px;
    margin-top: 8px;
  }

  .dot {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  /* The way to invite people, at the end of the row on a phone. */
  &.invite {
    display: none;
  }

  .plus {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 60px;
    height: 60px;
    border: 2px dashed ${ws.field};
    border-radius: 50%;
  }

  @media ${PHONE} {
    &,
    &.invite {
      display: flex;
    }

    position: relative;
    flex: none;
    align-items: center;
    width: 76px;
    min-height: 82px;
    padding: 0;
    border-radius: 10px;
    background: none;
    box-shadow: none;
    font-size: 14px;
    text-align: center;

    .face {
      margin-bottom: 6px;
    }

    .job {
      display: none;
    }

    .strong,
    .status {
      display: block;
      max-width: 100%;
      margin: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .status {
      color: ${ws.inkSoft};
      font-size: 13px;
    }

    .dot {
      position: absolute;
      top: 43px;
      left: 50px;
      width: 13px;
      height: 13px;
      border: 3px solid ${ws.lawn};
    }

    /* The whole face is the button. */
    && .message {
      position: absolute;
      inset: 0;
      color: transparent;
      background: none;
    }
  }
`

const Note = styled(Panel)`
  display: grid;
  justify-items: start;
  gap: 12px;
  margin-top: 14px;
  padding: 20px;
`

const Messages = styled(Panel).attrs({ as: 'ul' })`
  && {
    margin-top: 14px;
    padding: 4px 20px;
  }

  li + li {
    border-top: 1px solid ${ws.line};
  }

  button {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 15px 0;
    border: 0;
    border-radius: 4px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  button:hover .text {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .words {
    flex: 1;
    min-width: 0;
    display: grid;
  }

  .line {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  .line .soft,
  .text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .line .when {
    flex: none;
    margin-left: auto;
  }

  .unread {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${ws.blue};
  }

  @media ${PHONE} {
    && {
      margin-top: 12px;
      padding: 2px 14px;
    }

    button {
      padding: 12px 0;
    }
  }
`

const Office = styled(Panel)`
  overflow: hidden;

  img {
    display: block;
    width: 100%;
    height: auto;
    background: ${ws.lawn};
    image-rendering: pixelated;
  }

  .inside {
    padding: 20px 24px 14px;
  }

  .today {
    margin: 28px 0 4px;
  }

  .meeting {
    display: grid;
    grid-template-columns: minmax(4.4em, auto) minmax(0, 1fr) auto;
    align-items: center;
    gap: 14px;
    padding: 14px 0;
  }

  .meeting + .meeting {
    border-top: 1px solid ${ws.line};
  }

  .time {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .words {
    display: grid;
  }

  @media ${PHONE} {
    /* Closer in on the desks: the whole floor is too small to enjoy here. */
    .picture {
      aspect-ratio: 1.95;
      overflow: hidden;
    }

    .picture img {
      width: 190%;
      margin: -13.5% 0 0 -48%;
    }

    .inside {
      padding: 16px 16px 12px;
    }

    .today {
      margin-top: 20px;
    }

    .day {
      position: relative;
    }

    /* On the same line as "Today". */
    && .schedule {
      position: absolute;
      top: -10px;
      right: 0;
    }
  }

  @media (min-width: 520px) and ${PHONE} {
    .picture {
      aspect-ratio: 2.9;
    }

    .picture img {
      width: 130%;
      margin: -8.5% 0 0 -15%;
    }
  }

  /* The picture goes beside the button, so that both are on the screen. */
  @media ${SIDEWAYS} {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(300px, 3fr);

    .picture {
      position: relative;
      aspect-ratio: auto;
      min-height: 200px;
    }

    .picture img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      object-fit: cover;
    }

    .inside {
      padding: 16px 18px 10px;
    }

    .today {
      margin-top: 18px;
    }
  }
`

function network() {
  return (phaserGame.scene.keys.bootstrap as Bootstrap).network
}

// Runs now, then again every `ms` while the tab is showing.
function useEvery(ms: number, run: () => void, key: string) {
  useEffect(() => {
    run()
    const again = () => {
      if (document.visibilityState === 'visible') run()
    }
    const timer = setInterval(again, ms)
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
    }
    // `run` is new on every render. Only the key restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, key])
}

const isToday = (ms: number, now: number) => new Date(ms).toDateString() === new Date(now).toDateString()

function greeting(now: number) {
  const hour = new Date(now).getHours()
  return hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening'
}

function whoIsIn(names: string[]) {
  if (names.length === 1) return `${names[0]} is in`
  if (names.length === 2) return `${names[0]} and ${names[1]} are in`
  const more = names.length - 2
  return `${names[0]}, ${names[1]} and ${more} ${more === 1 ? 'other' : 'others'} are in`
}

function messageTime(ms: number, now: number) {
  if (isToday(ms, now)) return formatClock(ms)
  return new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short' })
}

interface PersonCard extends Contact {
  jobTitle: string
  photo?: string
  status?: string
  note?: OfficePerson['statusNote']
}

interface Props {
  onGo: (section: ShellSection) => void
  onSchedule: () => void
  onJoinOffice: () => void
  onJoinMeeting: (id: string) => void
  joining: boolean
}

export default function HomePanel({ onGo, onSchedule, onJoinOffice, onJoinMeeting, joining }: Props) {
  const dispatch = useAppDispatch()
  const team = useAppSelector((state) => state.account.currentTeam)
  const teamId = team?.id ?? ''
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const myName = useAppSelector((state) => state.user.savedProfile?.name ?? '')
  const inOffice = useAppSelector((state) => state.room.roomJoined)
  const conversations = useAppSelector((state) => state.messages.conversations)

  const [now, setNow] = useState(() => Date.now())
  const [members, setMembers] = useState<TeamMember[] | null>(null)
  const [meetings, setMeetings] = useState<MeetingItem[] | null>(null)
  // null: not known. That is also the answer from a server that cannot say yet.
  const [office, setOffice] = useState<OfficePerson[] | null>(null)
  const [asked, setAsked] = useState(false)

  useEvery(PEOPLE_EVERY, () => {
    network()
      .listOfficePeople(teamId)
      .then(setOffice)
      .catch(() => {})
      .finally(() => setAsked(true))
  }, teamId)

  useEvery(REST_EVERY, () => {
    setNow(Date.now())
    network().listTeamMembers(teamId).then(setMembers).catch(() => setMembers((m) => m ?? []))
    network().listMeetings().then(setMeetings).catch(() => setMeetings((m) => m ?? []))
  }, teamId)

  const openConversation = (key: string) => {
    dispatch(setActiveConversation(key))
    onGo('chat')
  }

  const message = (person: Contact) => {
    const info = directMessageInfo(person)
    rememberContact(person)
    dispatch(ensureConversation(info))
    network().openConversation(info)
    openConversation(info.key)
  }

  const teammates: PersonCard[] = (members ?? []).filter((m) => m.userId !== myUserId)
  const inside: PersonCard[] = (office ?? [])
    .filter((p) => p.userId !== myUserId)
    .map((p) => {
      const member = teammates.find((m) => m.userId === p.userId)
      return { userId: p.userId, name: p.name, jobTitle: member?.jobTitle || p.jobTitle, photo: member?.photo, status: p.status, note: p.statusNote }
    })
  const cards = inside.length > 0 ? inside : teammates
  const loading = !asked || members === null

  let peopleTitle = 'Your team'
  if (inside.length > 0) peopleTitle = whoIsIn(inside.map((p) => p.name))
  else if (!loading && office && teammates.length > 0) peopleTitle = inOffice ? 'You’re the only one in' : 'Nobody’s in yet'

  const canInvite = team?.role === 'owner' || team?.role === 'admin'
  let people: ReactNode
  if (loading) {
    people = (
      <Cards aria-busy="true" aria-label="Loading your team">
        {[0, 1, 2, 3].map((i) => <Card key={i} />)}
      </Cards>
    )
  } else if (cards.length === 0) {
    people = (
      <Note>
        <p>It’s just you so far. {canInvite ? 'Share your invite code and your team can walk in.' : 'Your team shows up here when they join.'}</p>
        {canInvite && <Button variant="outlined" onClick={() => onGo('team')}>Get the invite code</Button>}
      </Note>
    )
  } else {
    people = (
      <>
        <Cards>
          {cards.slice(0, MAX_CARDS).map((p) => {
            const status = p.status ? OFFICE_STATUS[p.status] ?? OFFICE_STATUS[PlayerStatus.AVAILABLE] : null
            return (
              <Card key={p.userId}>
                <span className="face"><Face name={p.name} photo={p.photo} size={60} /></span>
                <span className="strong">{p.name}</span>
                {p.jobTitle && <span className="soft small job">{p.jobTitle}</span>}
                {status && (
                  <span className="status small">
                    <span className="dot" style={{ background: status.color }} />
                    {noteLabel(p.note, now) || status.label}
                  </span>
                )}
                <Button className="message" sx={{ px: 0, mt: 'auto', minWidth: 0 }} aria-label={`Message ${p.name}`} onClick={() => message({ userId: p.userId, name: p.name })}>
                  Message
                </Button>
              </Card>
            )
          })}
          {canInvite && (
            <Card className="invite">
              <span className="face plus"><AddIcon /></span>
              <span className="strong">Invite</span>
              <Button className="message" onClick={() => onGo('team')}>Invite teammates</Button>
            </Card>
          )}
        </Cards>
        {cards.length > MAX_CARDS && <Button sx={{ px: 0 }} onClick={() => onGo('team')}>See the whole team</Button>}
      </>
    )
  }

  const recent = conversationsOfTeam(conversations, teamId)
    .filter((c) => c.messages.length > 0)
    .map((c) => ({ c, last: c.messages[c.messages.length - 1] }))
    .sort((a, b) => b.last.createdAt - a.last.createdAt)
    .slice(0, MAX_MESSAGES)

  const where = (c: Conversation, mine: boolean) => {
    if (c.kind === 'room') return `#${c.title}`
    return mine ? `to ${c.title}` : 'Direct message'
  }

  const open = (meetings ?? []).filter((m) => !m.cancelled && m.startsAt + m.durationMin * 60000 > now).sort((a, b) => a.startsAt - b.startsAt)
  const today = open.filter((m) => m.startsAt <= now || isToday(m.startsAt, now))
  const firstName = myName.trim().split(/\s+/)[0]

  return (
    <Desk>
      <h1>{firstName ? `${greeting(now)}, ${firstName}.` : `${greeting(now)}.`}</h1>
      <AlertsCard />
      <div className="columns">
        <div>
          <section className="people" aria-labelledby="home-people">
            <h2 id="home-people">{peopleTitle}</h2>
            {people}
          </section>
          <section aria-labelledby="home-messages">
            <h2 id="home-messages">Messages</h2>
            {recent.length === 0 ? (
              <Note>
                <p>No messages yet. The General channel is shared with your whole team.</p>
                <Button variant="outlined" onClick={() => openConversation(roomKey(teamId, STARTER_CHANNELS[0].slug))}>Open General</Button>
              </Note>
            ) : (
              <Messages>
                {recent.map(({ c, last }) => {
                  const mine = last.senderId === myUserId
                  return (
                    <li key={c.key}>
                      <button type="button" onClick={() => openConversation(c.key)}>
                        <Face name={last.name} photo={members?.find((m) => m.userId === last.senderId)?.photo} />
                        <span className="words">
                          <span className="line">
                            <span className="strong">{mine ? 'You' : last.name}</span>
                            <span className="soft small">{where(c, mine)}</span>
                            <span className="soft small when">{messageTime(last.createdAt, now)}</span>
                          </span>
                          <span className="text">{plainText(last.text)}</span>
                        </span>
                        {c.unread > 0 && <span className="unread"><Unseen>Unread</Unseen></span>}
                      </button>
                    </li>
                  )
                })}
              </Messages>
            )}
          </section>
        </div>

        <Office aria-label="Office and meetings">
          <div className="picture"><img src={`/workspace/${inside.length > 0 || inOffice ? 'office-people' : 'office-empty'}.webp`} width={1880} height={908} alt="" /></div>
          <div className="inside">
            <Button variant="contained" size="large" fullWidth disabled={joining} onClick={inOffice ? () => onGo('office') : onJoinOffice}>
              {inOffice ? 'Back to the office' : joining ? 'Opening the office…' : 'Join the office'}
            </Button>
            <div className="day">
              <h2 className="today">Today</h2>
              {meetings === null && <p className="soft">Loading meetings…</p>}
              {meetings !== null && today.length === 0 && (
                <p className="soft">
                  {open.length > 0
                    ? `Nothing today. Next is ${open[0].title}, ${new Date(open[0].startsAt).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })} at ${formatClock(open[0].startsAt)}.`
                    : 'No meetings today.'}
                </p>
              )}
              <ul>
                {today.map((m, i) => (
                  <li className="meeting" key={m.id}>
                    <span className="time">{formatClock(m.startsAt)}</span>
                    <span className="words">
                      <span className="strong">{m.title}</span>
                      <span className="soft small">{m.durationMin} min, set up by {m.createdByName}</span>
                    </span>
                    {/* The next meeting, and any other that has started. You leave the office before joining one. */}
                    {!inOffice && (i === 0 || m.startsAt <= now) && (
                      <Button variant="outlined" disabled={joining} aria-label={`Join ${m.title}`} onClick={() => onJoinMeeting(m.id)}>Join</Button>
                    )}
                  </li>
                ))}
              </ul>
              <Button className="schedule" sx={{ px: 0 }} onClick={onSchedule}>Schedule a meeting</Button>
            </div>
          </div>
        </Office>
      </div>
    </Desk>
  )
}
