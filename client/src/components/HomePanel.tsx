import React, { ReactNode, useEffect, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import { PlayerStatus } from '../../../types/PlayerStatus'
import { useAppDispatch, useAppSelector } from '../hooks'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import type { OfficePerson, TeamMember } from '../services/Network'
import {
  Conversation, STARTER_CHANNELS, ensureConversation, readChannelList, roomKey, roomTarget, setActiveConversation,
} from '../stores/MessagesStore'
import { Face, Panel, PHONE, ws } from '../theme/workspace'
import { Contact, conversationsOfTeam, directMessageInfo, readContacts, rememberContact } from '../utils/directMessages'
import type { MeetingItem } from '../utils/meetings'
import { formatClock, noteLabel } from '../utils/status'
import { ShellSection, Unseen } from './TeamShell'

const PEOPLE_EVERY = 15000
const REST_EVERY = 60000
const MAX_CARDS = 8
const MAX_MESSAGES = 5
const MAX_DIRECT = 10

const STATUS: Record<string, { label: string; color: string }> = {
  [PlayerStatus.AVAILABLE]: { label: 'Available', color: ws.free },
  [PlayerStatus.BUSY]: { label: 'Busy', color: ws.busy },
  [PlayerStatus.IN_MEETING]: { label: 'In a meeting', color: ws.busy },
  [PlayerStatus.AWAY]: { label: 'Away', color: ws.away },
  [PlayerStatus.DND]: { label: 'Do not disturb', color: ws.busy },
}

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

  /* The sidebar shows the team and these buttons on wider screens. */
  .phone {
    display: none;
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
    padding: 22px 16px 20px;

    h1 {
      font-size: 42px;
    }

    .columns {
      margin-top: 20px;
    }

    .phone {
      display: block;
    }

    .account {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 20px;
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid rgb(18 38 43 / 0.15);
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
  onSwitchTeam: () => void
  onSignOut: () => void
}

export default function HomePanel({ onGo, onSchedule, onJoinOffice, onJoinMeeting, joining, onSwitchTeam, onSignOut }: Props) {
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

  // Loads recent messages, so Home has something to show before you open Chat.
  useEffect(() => {
    for (const c of [...STARTER_CHANNELS, ...readChannelList(teamId)]) {
      network().openConversation({ key: roomKey(teamId, c.slug), kind: 'room', title: c.title, target: roomTarget(teamId, c.slug) })
    }
  }, [teamId])
  useEffect(() => {
    if (!members) return
    const teammates = new Set(members.map((m) => m.userId))
    for (const c of readContacts().filter((c) => c.userId !== myUserId && teammates.has(c.userId)).slice(-MAX_DIRECT)) {
      network().openConversation(directMessageInfo(c))
    }
  }, [members, myUserId])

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

  let people: ReactNode
  if (loading) {
    people = (
      <Cards aria-busy="true" aria-label="Loading your team">
        {[0, 1, 2, 3].map((i) => <Card key={i} />)}
      </Cards>
    )
  } else if (cards.length === 0) {
    const canInvite = team?.role === 'owner' || team?.role === 'admin'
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
            const status = p.status ? STATUS[p.status] ?? STATUS[PlayerStatus.AVAILABLE] : null
            return (
              <Card key={p.userId}>
                <span className="face"><Face name={p.name} photo={p.photo} size={60} /></span>
                <span className="strong">{p.name}</span>
                {p.jobTitle && <span className="soft small">{p.jobTitle}</span>}
                {status && (
                  <span className="status small">
                    <span className="dot" style={{ background: status.color }} />
                    {noteLabel(p.note, now) || status.label}
                  </span>
                )}
                <Button sx={{ px: 0, mt: 'auto', minWidth: 0 }} aria-label={`Message ${p.name}`} onClick={() => message({ userId: p.userId, name: p.name })}>
                  Message
                </Button>
              </Card>
            )
          })}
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
      <p className="phone soft">{team?.name}</p>
      <h1>{firstName ? `${greeting(now)}, ${firstName}.` : `${greeting(now)}.`}</h1>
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
                          <span className="text">{last.text}</span>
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
          <img src={`/workspace/${inside.length > 0 || inOffice ? 'office-people' : 'office-empty'}.webp`} width={1880} height={908} alt="" />
          <div className="inside">
            <Button variant="contained" size="large" fullWidth disabled={joining} onClick={inOffice ? () => onGo('office') : onJoinOffice}>
              {inOffice ? 'Back to the office' : joining ? 'Opening the office…' : 'Join the office'}
            </Button>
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
            <Button sx={{ px: 0 }} onClick={onSchedule}>Schedule a meeting</Button>
          </div>
        </Office>
      </div>
      <div className="phone account">
        <Button sx={{ px: 0 }} onClick={onSwitchTeam}>Switch team</Button>
        <Button sx={{ px: 0 }} onClick={onSignOut}>Sign out</Button>
      </div>
    </Desk>
  )
}
