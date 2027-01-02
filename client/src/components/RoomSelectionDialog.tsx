import React, { ReactNode, useState, useEffect } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import useMediaQuery from '@mui/material/useMediaQuery'
import { ThemeProvider } from '@mui/material/styles'
import { BackIcon } from '../icons'
import { quiverMuiTheme } from '../theme/quiver'
import { Panel, PHONE, SIDEWAYS, workspaceMuiTheme, ws } from '../theme/workspace'

import { CustomRoomTable } from './CustomRoomTable'
import { CreateRoomForm } from './CreateRoomForm'
import MeetingsDialog from './MeetingsDialog'
import FrontDoor from './FrontDoor'
import HomePanel from './HomePanel'
import SignInPanel from './SignInPanel'
import TeamSettingsDialog from './TeamSettingsDialog'
import TeamPickerPanel from './TeamPickerPanel'
import TeamShell, { Page, ShellSection } from './TeamShell'
import OfficeHost from './OfficeHost'
import MessagesPanel from './MessagesPanel'
import { useAppSelector, useAppDispatch } from '../hooks'
import {
  Conversation, STARTER_CHANNELS, ensureConversation, setActiveConversation,
} from '../stores/MessagesStore'

import { conversationsOfTeam } from '../utils/directMessages'
import { onOpenLink } from '../utils/notify'
import { Event, phaserEvents } from '../events/EventCenter'
import { addToast } from '../stores/ToastStore'
import store from '../stores'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'

// Shown where the conversation would be, before one is picked.
const PickConversation = styled.div`
  margin: auto;
  padding: 32px;
  max-width: 440px;

  h2 {
    margin: 0 0 8px;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.04em;
  }

  p {
    margin: 0 0 18px;
    color: ${ws.inkSoft};
  }
`

const OfficeCard = styled(Panel)`
  overflow: hidden;

  img {
    display: block;
    width: 100%;
    height: auto;
    background: ${ws.lawn};
    image-rendering: pixelated;
  }

  .inside {
    display: grid;
    justify-items: start;
    gap: 18px;
    padding: 24px;
  }

  p {
    margin: 0;
    max-width: 60ch;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  /* The picture goes beside the button, so that both are on the screen. */
  @media ${SIDEWAYS} {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(300px, 3fr);

    img {
      height: 0;
      min-height: 100%;
      object-fit: cover;
    }

    .inside {
      align-content: center;
      padding: 18px;
    }
  }
`

const RoomCard = styled(Panel)`
  display: grid;
  justify-items: start;
  gap: 20px;
  padding: 24px;
`

const noop = () => {}

function RoomSelectionInner({ officeContent }: { officeContent?: ReactNode }) {
  const [section, setSection] = useState<ShellSection>('home')
  const [showCustomRoom, setShowCustomRoom] = useState(false)
  const [showCreateRoomForm, setShowCreateRoomForm] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [autoJoining, setAutoJoining] = useState(false)
  const [joining, setJoining] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const lobbyJoined = useAppSelector((state) => state.room.lobbyJoined)
  const roomJoined = useAppSelector((state) => state.room.roomJoined)
  const authStatus = useAppSelector((state) => state.account.authStatus)
  const currentTeam = useAppSelector((state) => state.account.currentTeam)
  const currentTeamId = currentTeam?.id ?? null
  // A channel of a team you switched away from does not count.
  const activeConversation = useAppSelector((state) =>
    conversationsOfTeam(state.messages.conversations, currentTeamId ?? '').find((c) => c.key === state.messages.activeKey)
  )
  const latestKey = useAppSelector((state) => {
    const last = (c: Conversation) => c.messages[c.messages.length - 1]?.createdAt ?? 0
    const [latest] = conversationsOfTeam(state.messages.conversations, currentTeamId ?? '').sort((a, b) => last(b) - last(a))
    return latest && last(latest) > 0 ? latest.key : null
  })
  const unread = useAppSelector((state) =>
    conversationsOfTeam(state.messages.conversations, currentTeamId ?? '').reduce((n, c) => n + c.unread, 0)
  )
  const dispatch = useAppDispatch()
  // On narrow screens the channel list and the conversation take turns.
  const narrow = useMediaQuery(PHONE)

  const go = (next: ShellSection) => {
    setScheduling(false)
    setSection(next)
  }

  // However you joined, from Home, a meeting or an invite link, the office is what you see next.
  useEffect(() => {
    if (roomJoined || autoJoining) setSection('office')
  }, [roomJoined, autoJoining])

  // Beside the list there is room for a conversation, so Chat opens on the latest one.
  useEffect(() => {
    if (section === 'chat' && !narrow && !activeConversation && latestKey) dispatch(setActiveConversation(latestKey))
  }, [section, narrow, activeConversation, latestKey, dispatch])

  // Auto-join from ?room=<matchId> invite link
  useEffect(() => {
    if (!lobbyJoined || !currentTeamId) return
    const params = new URLSearchParams(window.location.search)
    const roomId = params.get('room')
    if (!roomId) return
    setAutoJoining(true)
    const bootstrap = phaserGame.scene.keys.bootstrap as Bootstrap
    bootstrap.network
      .joinById(roomId)
      .then(() => {
        // remove ?room= from URL without reload
        const url = new URL(window.location.href)
        url.searchParams.delete('room')
        window.history.replaceState({}, '', url.toString())
        bootstrap.launchGame()
      })
      .catch((e: Error) => {
        setAutoJoining(false)
        setJoinError(e?.message ?? 'Could not join the office.')
      })
  }, [lobbyJoined, currentTeamId])

  // Auto-join from ?meeting=<id> link for a scheduled meeting
  useEffect(() => {
    if (!lobbyJoined || !currentTeamId) return
    const meetingId = new URLSearchParams(window.location.search).get('meeting')
    if (!meetingId) return
    setAutoJoining(true)
    const bootstrap = phaserGame.scene.keys.bootstrap as Bootstrap
    bootstrap.network
      .joinMeeting(meetingId)
      .then(() => {
        const url = new URL(window.location.href)
        url.searchParams.delete('meeting')
        window.history.replaceState({}, '', url.toString())
        bootstrap.launchGame()
      })
      .catch((e: Error) => {
        setAutoJoining(false)
        setJoinError(e?.message ?? 'This meeting is no longer available.')
      })
  }, [lobbyJoined, currentTeamId])

  // Joins a room, then starts the game in it.
  const enter = (join: () => Promise<void>, failed: string) => {
    if (joining) return
    setJoining(true)
    join()
      .then(() => (phaserGame.scene.keys.bootstrap as Bootstrap).launchGame())
      .catch((error: Error) => {
        setJoinError(error?.message ?? failed)
        network().calls.officeFailed()
      })
      .finally(() => setJoining(false))
  }

  const handleConnect = () => enter(() => network().joinOrCreatePublic(), 'Could not join the office.')

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network

  // Calls happen in the office. Making one or accepting one opens it.
  const joiningCall = useAppSelector((state) => state.call.joining)
  const calling = useAppSelector((state) => state.call.ringing?.stage === 'entering')
  useEffect(() => {
    if ((!joiningCall && !calling) || !currentTeamId) return
    if (roomJoined) setSection('office')
    else enter(() => (joiningCall ? network().joinById(joiningCall.roomId) : network().joinOrCreatePublic()), 'Could not join the office.')
    // `enter` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joiningCall, calling, currentTeamId, roomJoined])
  useEffect(() => {
    const toOffice = () => setSection('office')
    phaserEvents.on(Event.OUTGOING_CALL, toOffice)
    phaserEvents.on(Event.CALL_CONNECTED, toOffice)
    return () => {
      phaserEvents.off(Event.OUTGOING_CALL, toOffice)
      phaserEvents.off(Event.CALL_CONNECTED, toOffice)
    }
  }, [])

  // The chat or call an alert is about: ?team=<id>&chat=<key> or ?team=<id>&call=<user id>.
  // It is in the address when the alert opened Workverse, and comes as a message when it was open.
  useEffect(() => {
    if (!lobbyJoined) return
    const open = async (address: string) => {
      const { searchParams } = new URL(address, window.location.origin)
      const [team, chat, call] = ['team', 'chat', 'call'].map((name) => searchParams.get(name))
      if (call) {
        network().calls.accept(call)
        return
      }
      if (!chat) return
      try {
        const { account, room } = store.getState()
        if (team && team !== account.currentTeam?.id) {
          if (room.roomJoined) {
            // Their office is another one, so start afresh there.
            window.location.assign(address)
            return
          }
          await network().selectTeam(team)
        }
        if (await network().showConversation(chat)) go('chat')
      } catch (e) {
        console.warn('Could not open the chat', e)
        dispatch(addToast({ type: 'info', message: 'That chat could not be opened. Look for it in Chat.' }))
      }
    }
    open(window.location.href)
    const url = new URL(window.location.href)
    for (const name of ['team', 'chat', 'call']) url.searchParams.delete(name)
    window.history.replaceState({}, '', url.toString())
    return onOpenLink(open)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobbyJoined])

  // Opens the team's General channel from the empty chat view.
  const openGeneral = () => {
    if (!currentTeamId) return
    const info = network().channelInfo(currentTeamId, STARTER_CHANNELS[0])
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    network().openConversation(info)
  }

  const snackbars = (
    <Snackbar
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      open={joinError !== null}
      autoHideDuration={5000}
      onClose={() => setJoinError(null)}
    >
      <Alert severity="error" sx={{ boxShadow: '0 8px 24px rgb(18 38 43 / 0.18)' }}>{joinError}</Alert>
    </Snackbar>
  )

  // Signed in with a team and connected: the workspace.
  if (authStatus === 'signedIn' && currentTeam && lobbyJoined) {
    let list: ReactNode | undefined
    let body: ReactNode
    const inOffice = section === 'office' && roomJoined && !!officeContent

    if (section === 'home') {
      body = (
        <HomePanel
          onGo={go}
          onSchedule={() => {
            setScheduling(true)
            setSection('meetings')
          }}
          onJoinOffice={handleConnect}
          onJoinMeeting={(id) => enter(() => network().joinMeeting(id), 'Could not join the meeting.')}
          joining={joining}
        />
      )
    } else if (section === 'chat') {
      const conversation = activeConversation && (
        <MessagesPanel embedded pane="conversation" onBack={narrow ? () => dispatch(setActiveConversation(null)) : undefined} />
      )
      if (narrow) {
        body = conversation || <MessagesPanel embedded pane="list" />
      } else {
        list = <MessagesPanel embedded pane="list" />
        body = conversation || (
          <PickConversation>
            <h2>Pick a conversation</h2>
            <p>Channels are shared with your whole team. Direct messages are private between two people.</p>
            <Button variant="contained" size="large" onClick={openGeneral}>
              Open General
            </Button>
          </PickConversation>
        )
      }
    } else if (section === 'team') {
      body = (
        <Page>
          <h1>Team</h1>
          <TeamSettingsDialog embedded onClose={noop} onOpenChat={() => go('chat')} />
        </Page>
      )
    } else if (section === 'meetings') {
      body = (
        <Page $width={860}>
          <h1>Meetings</h1>
          <MeetingsDialog embedded startWithForm={scheduling} onClose={noop} />
        </Page>
      )
    } else if (inOffice) {
      // In the room: the game runs inside the pane, with the workspace still on the left.
      // The game's panels are dark, so they keep their own theme.
      body = (
        <ThemeProvider theme={quiverMuiTheme}>
          <OfficeHost>{officeContent}</OfficeHost>
        </ThemeProvider>
      )
    } else if (autoJoining) {
      body = (
        <Page>
          <h1>Opening the office</h1>
          <LinearProgress sx={{ maxWidth: 420 }} />
        </Page>
      )
    } else if (showCreateRoomForm || showCustomRoom) {
      const back = () => (showCreateRoomForm ? setShowCreateRoomForm(false) : setShowCustomRoom(false))
      body = (
        <Page>
          <Button startIcon={<BackIcon />} onClick={back} sx={{ px: 0, mb: 1 }}>
            {showCreateRoomForm ? 'All rooms' : 'Office'}
          </Button>
          <h1>{showCreateRoomForm ? 'New room' : 'Rooms'}</h1>
          <RoomCard>
            {showCreateRoomForm ? (
              <CreateRoomForm />
            ) : (
              <>
                <CustomRoomTable />
                <Button variant="contained" size="large" onClick={() => setShowCreateRoomForm(true)}>
                  Create a room
                </Button>
              </>
            )}
          </RoomCard>
        </Page>
      )
    } else {
      body = (
        <Page $width={860}>
          <h1>Office</h1>
          <OfficeCard>
            <img src="/workspace/office-empty.webp" width={1880} height={908} alt="" />
            <div className="inside">
              <p>Walk around with your team and step up to someone to talk. Need some privacy? Make a room of your own.</p>
              <div className="actions">
                <Button variant="contained" size="large" disabled={joining} onClick={handleConnect}>
                  {joining ? 'Opening the office…' : 'Join the office'}
                </Button>
                <Button variant="outlined" sx={{ minHeight: 52 }} onClick={() => setShowCustomRoom(true)}>
                  Find or create a room
                </Button>
              </div>
            </div>
          </OfficeCard>
        </Page>
      )
    }

    return (
      <>
        {snackbars}
        <TeamShell
          section={section}
          onSectionChange={go}
          teamName={currentTeam.name}
          unread={unread}
          list={list}
          onSwitchTeam={() => network().clearCurrentTeam()}
          onSignOut={() => network().signOut()}
        >
          {body}
        </TeamShell>
      </>
    )
  }

  // Joined a room without the shell (should not normally happen): show the game full-window.
  if (roomJoined && officeContent) {
    return <ThemeProvider theme={quiverMuiTheme}>{officeContent}</ThemeProvider>
  }

  return (
    <>
      {snackbars}
      <FrontDoor>
        {authStatus === 'signedOut' ? (
          <SignInPanel />
        ) : authStatus === 'signedIn' && !currentTeam ? (
          <TeamPickerPanel />
        ) : (
          <>
            <h1>One moment.</h1>
            <p id="connecting">Opening your workspace…</p>
            <LinearProgress aria-labelledby="connecting" />
          </>
        )}
      </FrontDoor>
    </>
  )
}

// The workspace and the sign-in screens share the landing page's look.
export default function RoomSelectionDialog({ officeContent }: { officeContent?: ReactNode }) {
  return (
    <ThemeProvider theme={workspaceMuiTheme}>
      <RoomSelectionInner officeContent={officeContent} />
    </ThemeProvider>
  )
}
