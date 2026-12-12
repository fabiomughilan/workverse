import React, { ReactNode, useState, useEffect } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import LinearProgress from '@mui/material/LinearProgress'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import useMediaQuery from '@mui/material/useMediaQuery'
import { ThemeProvider } from '@mui/material/styles'
import HelpOutlineIcon from '@mui/icons-material/HelpOutlined'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { quiver, quiverMuiTheme } from '../theme/quiver'
import { AuraBackdrop, AuraStage, GlassPanel, ShinyText } from '../theme/aura'

import { CustomRoomTable } from './CustomRoomTable'
import { CreateRoomForm } from './CreateRoomForm'
import MeetingsDialog from './MeetingsDialog'
import SignInPanel from './SignInPanel'
import TeamSettingsDialog from './TeamSettingsDialog'
import TeamPickerPanel from './TeamPickerPanel'
import TeamShell, { ShellSection, ShellEmptyState } from './TeamShell'
import OfficeHost from './OfficeHost'
import MessagesPanel from './MessagesPanel'
import { useAppSelector, useAppDispatch } from '../hooks'
import {
  ensureConversation, setActiveConversation, STARTER_CHANNELS, roomKey, roomTarget,
} from '../stores/MessagesStore'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'

const CustomRoomWrapper = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  justify-content: center;

  .tip {
    font-size: 18px;
  }
`

const TitleWrapper = styled.div`
  display: grid;
  width: 100%;

  .back-button {
    grid-column: 1;
    grid-row: 1;
    justify-self: start;
    align-self: center;
  }

  h1 {
    grid-column: 1;
    grid-row: 1;
    justify-self: center;
    align-self: center;
  }
`

const Title = styled.h1`
  font-size: 1.5rem;
  font-weight: 600;
  color: ${quiver.foreground};
  text-align: center;
`

// Office section: the custom room views sit centred in the main pane.
const OfficePane = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
`

const ProgressBarWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;

  h3 {
    margin: 0 0 0.75rem;
    font-size: 0.875rem;
    font-weight: 500;
    color: ${quiver.mutedForeground};
  }
`

const ProgressBar = styled(LinearProgress)`
  width: min(360px, 70vw);
`

const BackRow = styled.div`
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid ${quiver.border};
`

const noop = () => {}

function RoomSelectionInner({ officeContent }: { officeContent?: ReactNode }) {
  const [section, setSection] = useState<ShellSection>('chat')
  const [showCustomRoom, setShowCustomRoom] = useState(false)
  const [showCreateRoomForm, setShowCreateRoomForm] = useState(false)
  const [showSnackbar, setShowSnackbar] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [autoJoining, setAutoJoining] = useState(false)
  const lobbyJoined = useAppSelector((state) => state.room.lobbyJoined)
  const roomJoined = useAppSelector((state) => state.room.roomJoined)
  const authStatus = useAppSelector((state) => state.account.authStatus)
  const currentTeam = useAppSelector((state) => state.account.currentTeam)
  const currentTeamId = currentTeam?.id ?? null
  const activeChatKey = useAppSelector((state) => state.messages.activeKey)
  const activeConversation = useAppSelector((state) =>
    state.messages.activeKey ? state.messages.conversations[state.messages.activeKey] : undefined
  )
  const dispatch = useAppDispatch()
  // On narrow screens the channel list and the conversation take turns.
  const narrow = useMediaQuery('(max-width: 760px)')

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

  const handleConnect = () => {
    if (lobbyJoined) {
      const bootstrap = phaserGame.scene.keys.bootstrap as Bootstrap
      bootstrap.network
        .joinOrCreatePublic()
        .then(() => bootstrap.launchGame())
        .catch((error: Error) => setJoinError(error?.message ?? 'Could not join the office.'))
    } else {
      setShowSnackbar(true)
    }
  }

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network

  // Opens the team's General channel from the empty chat view.
  const openGeneral = () => {
    if (!currentTeamId) return
    const general = STARTER_CHANNELS[0]
    const info = {
      key: roomKey(currentTeamId, general.slug),
      kind: 'room' as const,
      title: general.title,
      target: roomTarget(currentTeamId, general.slug),
    }
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    network().openConversation(info)
  }

  const snackbars = (
    <>
      <Snackbar
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        open={showSnackbar}
        autoHideDuration={3000}
        onClose={() => {
          setShowSnackbar(false)
        }}
      >
        <Alert
          severity="error"
          variant="outlined"
          // overwrites the dark theme on render
          style={{ background: '#2a1212', color: '#fca5a5' }}
        >
          Trying to connect to server, please try again!
        </Alert>
      </Snackbar>
      <Snackbar
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        open={joinError !== null}
        autoHideDuration={5000}
        onClose={() => setJoinError(null)}
      >
        <Alert severity="error" variant="outlined" style={{ background: '#2a1212', color: '#fca5a5' }}>
          {joinError}
        </Alert>
      </Snackbar>
    </>
  )

  const progress = (
    <ProgressBarWrapper>
      <h3> Connecting to server...</h3>
      <ProgressBar color="secondary" />
    </ProgressBarWrapper>
  )

  // Signed in with a team and connected: the Teams-style shell.
  if (authStatus === 'signedIn' && currentTeam && lobbyJoined) {
    let list: ReactNode | undefined
    let body: ReactNode

    if (section === 'chat') {
      if (!narrow) {
        list = <MessagesPanel embedded pane="list" />
        body = activeChatKey ? (
          <MessagesPanel embedded pane="conversation" />
        ) : (
          <ShellEmptyState>
            <h3>Start a conversation</h3>
            <p>Channels are shared with your whole team. Direct messages are private between two people.</p>
            <Button variant="contained" color="secondary" onClick={openGeneral}>
              Open General
            </Button>
          </ShellEmptyState>
        )
      } else if (activeChatKey) {
        body = (
          <>
            <BackRow>
              <Button size="small" color="inherit" startIcon={<ArrowBackIcon />} onClick={() => dispatch(setActiveConversation(null))}>
                Channels
              </Button>
            </BackRow>
            <MessagesPanel embedded pane="conversation" />
          </>
        )
      } else {
        body = <MessagesPanel embedded pane="list" />
      }
    } else if (section === 'team') {
      body = <TeamSettingsDialog embedded onClose={noop} onOpenChat={() => setSection('chat')} />
    } else if (section === 'meetings') {
      body = <MeetingsDialog embedded onClose={noop} />
    } else if (roomJoined && officeContent) {
      // In the room: the game runs inside the pane, with the workspace still on the left.
      body = <OfficeHost>{officeContent}</OfficeHost>
    } else if (autoJoining) {
      body = <OfficePane>{progress}</OfficePane>
    } else if (showCreateRoomForm) {
      body = (
        <OfficePane>
          <CustomRoomWrapper>
            <TitleWrapper>
              <IconButton className="back-button" onClick={() => setShowCreateRoomForm(false)}>
                <ArrowBackIcon />
              </IconButton>
              <Title>Create Custom Room</Title>
            </TitleWrapper>
            <CreateRoomForm />
          </CustomRoomWrapper>
        </OfficePane>
      )
    } else if (showCustomRoom) {
      body = (
        <OfficePane>
          <CustomRoomWrapper>
            <TitleWrapper>
              <IconButton className="back-button" onClick={() => setShowCustomRoom(false)}>
                <ArrowBackIcon />
              </IconButton>
              <Title>
                Custom Rooms
                <Tooltip title="We update the results in realtime, no refresh needed!" placement="top">
                  <IconButton>
                    <HelpOutlineIcon className="tip" />
                  </IconButton>
                </Tooltip>
              </Title>
            </TitleWrapper>
            <CustomRoomTable />
            <Button variant="contained" color="secondary" onClick={() => setShowCreateRoomForm(true)}>
              Create new room
            </Button>
          </CustomRoomWrapper>
        </OfficePane>
      )
    } else {
      body = (
        <ShellEmptyState>
          <h3>
            <ShinyText>Your office</ShinyText>
          </h3>
          <p>Walk around with your team and step up to someone to talk. Join the public office, or find a room for a private conversation.</p>
          <Button variant="contained" color="secondary" onClick={handleConnect}>
            Join the office
          </Button>
          <Actions>
            <Button variant="outlined" color="inherit" onClick={() => setShowCustomRoom(true)}>
              Find or create a room
            </Button>
            <Button variant="text" color="inherit" onClick={() => setSection('meetings')}>
              See scheduled meetings
            </Button>
          </Actions>
        </ShellEmptyState>
      )
    }

    return (
      <>
        {snackbars}
        <TeamShell
          section={section}
          onSectionChange={setSection}
          teamName={currentTeam.name}
          heading={
            section === 'chat' && activeConversation
              ? activeConversation.kind === 'room'
                ? `# ${activeConversation.title}`
                : activeConversation.title
              : undefined
          }
          role={currentTeam.role}
          list={list}
          onSwitchTeam={() => network().clearCurrentTeam()}
          onSignOut={() => network().signOut()}
          backdrop={!roomJoined}
        >
          {body}
        </TeamShell>
      </>
    )
  }

  // Joined a room without the shell (should not normally happen): show the game full-window.
  if (roomJoined && officeContent) {
    return <>{officeContent}</>
  }

  // Sign-in, team picking and connecting share the Aura backdrop and a centred glass card.
  const card =
    authStatus === 'signedOut' ? (
      <GlassPanel>
        <SignInPanel />
      </GlassPanel>
    ) : authStatus === 'signedIn' && !currentTeam ? (
      <GlassPanel>
        <TeamPickerPanel />
      </GlassPanel>
    ) : (
      <GlassPanel>
        <Title>
          Welcome to <ShinyText>Workverse</ShinyText>
        </Title>
      </GlassPanel>
    )

  return (
    <>
      {snackbars}
      <AuraBackdrop />
      <AuraStage>
        {card}
        {!lobbyJoined && authStatus !== 'signedOut' && <GlassPanel>{progress}</GlassPanel>}
      </AuraStage>
    </>
  )
}

// The signed-in workspace and the sign-in cards use the QuiverAI theme.
export default function RoomSelectionDialog({ officeContent }: { officeContent?: ReactNode }) {
  return (
    <ThemeProvider theme={quiverMuiTheme}>
      <RoomSelectionInner officeContent={officeContent} />
    </ThemeProvider>
  )
}
