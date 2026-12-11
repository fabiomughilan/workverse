import React, { ReactNode, useState, useEffect } from 'react'
import logo from '../images/logo.png'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import LinearProgress from '@mui/material/LinearProgress'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import useMediaQuery from '@mui/material/useMediaQuery'
import HelpOutlineIcon from '@mui/icons-material/HelpOutlined'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'

import { CustomRoomTable } from './CustomRoomTable'
import { CreateRoomForm } from './CreateRoomForm'
import MeetingsDialog from './MeetingsDialog'
import SignInPanel from './SignInPanel'
import TeamSettingsDialog from './TeamSettingsDialog'
import TeamPickerPanel from './TeamPickerPanel'
import TeamShell, { ShellSection } from './TeamShell'
import MessagesPanel from './MessagesPanel'
import { useAppSelector, useAppDispatch } from '../hooks'
import { setActiveConversation } from '../stores/MessagesStore'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'

const Backdrop = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  gap: 60px;
  align-items: center;
`

const Wrapper = styled.div`
  background: #222639;
  border-radius: 16px;
  padding: 36px 60px;
  box-shadow: 0px 0px 5px #0000006f;
`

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
  font-size: 24px;
  color: #eee;
  text-align: center;
`

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin: 20px 0;
  align-items: center;
  justify-content: center;

  img {
    border-radius: 8px;
    height: 120px;
  }
`

// Office section content, centred in the shell's main pane.
const OfficePane = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
`

const ProgressBarWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;

  h3 {
    color: #33ac96;
  }
`

const ProgressBar = styled(LinearProgress)`
  width: 360px;
`

const BackRow = styled.div`
  padding: 8px 12px;
  border-bottom: 1px solid #2e3058;
`

const noop = () => {}

export default function RoomSelectionDialog() {
  const [section, setSection] = useState<ShellSection>('chat')
  const [showCustomRoom, setShowCustomRoom] = useState(false)
  const [showCreateRoomForm, setShowCreateRoomForm] = useState(false)
  const [showSnackbar, setShowSnackbar] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [autoJoining, setAutoJoining] = useState(false)
  const lobbyJoined = useAppSelector((state) => state.room.lobbyJoined)
  const authStatus = useAppSelector((state) => state.account.authStatus)
  const currentTeam = useAppSelector((state) => state.account.currentTeam)
  const currentTeamId = currentTeam?.id ?? null
  const activeChatKey = useAppSelector((state) => state.messages.activeKey)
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
      .catch(() => {
        setAutoJoining(false)
        setShowSnackbar(true)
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
        .catch((error) => console.error(error))
    } else {
      setShowSnackbar(true)
    }
  }

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network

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
          style={{ background: '#fdeded', color: '#7d4747' }}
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
        <Alert severity="error" variant="outlined" style={{ background: '#fdeded', color: '#7d4747' }}>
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
        body = <MessagesPanel embedded pane="conversation" />
      } else if (activeChatKey) {
        body = (
          <>
            <BackRow>
              <Button size="small" color="secondary" startIcon={<ArrowBackIcon />} onClick={() => dispatch(setActiveConversation(null))}>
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
      body = <TeamSettingsDialog embedded onClose={noop} />
    } else if (section === 'meetings') {
      body = <MeetingsDialog embedded onClose={noop} />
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
        <OfficePane>
          <Content>
            <img src={logo} alt="logo" />
            <Button variant="contained" color="secondary" onClick={handleConnect}>
              Connect to public lobby
            </Button>
            <Button variant="outlined" color="secondary" onClick={() => setShowCustomRoom(true)}>
              Create/find custom rooms
            </Button>
            <Button variant="outlined" color="secondary" onClick={() => setSection('meetings')}>
              Scheduled meetings
            </Button>
          </Content>
        </OfficePane>
      )
    }

    return (
      <>
        {snackbars}
        <TeamShell
          section={section}
          onSectionChange={setSection}
          teamName={currentTeam.name}
          role={currentTeam.role}
          list={list}
          onSwitchTeam={() => network().clearCurrentTeam()}
          onSignOut={() => network().signOut()}
        >
          {body}
        </TeamShell>
      </>
    )
  }

  // Sign-in, team picking, and connecting keep the centred card.
  return (
    <>
      {snackbars}
      <Backdrop>
        <Wrapper>
          {authStatus === 'signedOut' ? (
            <SignInPanel />
          ) : authStatus === 'signedIn' && !currentTeam ? (
            <TeamPickerPanel />
          ) : (
            <Title>Welcome to Workverse</Title>
          )}
        </Wrapper>
        {!lobbyJoined && authStatus !== 'signedOut' && progress}
      </Backdrop>
    </>
  )
}
