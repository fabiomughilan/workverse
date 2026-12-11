import React, { useState, useEffect } from 'react'
import logo from '../images/logo.png'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import LinearProgress from '@mui/material/LinearProgress'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import HelpOutlineIcon from '@mui/icons-material/HelpOutlined'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'

import { CustomRoomTable } from './CustomRoomTable'
import { CreateRoomForm } from './CreateRoomForm'
import MeetingsDialog from './MeetingsDialog'
import SignInPanel from './SignInPanel'
import TeamSettingsDialog from './TeamSettingsDialog'
import TeamPickerPanel from './TeamPickerPanel'
import { useAppSelector } from '../hooks'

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

const TeamBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #aaa;
  font-size: 14px;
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

export default function RoomSelectionDialog() {
  const [showCustomRoom, setShowCustomRoom] = useState(false)
  const [showCreateRoomForm, setShowCreateRoomForm] = useState(false)
  const [showSnackbar, setShowSnackbar] = useState(false)
  const [showMeetings, setShowMeetings] = useState(false)
  const [showTeamSettings, setShowTeamSettings] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [autoJoining, setAutoJoining] = useState(false)
  const lobbyJoined = useAppSelector((state) => state.room.lobbyJoined)
  const authStatus = useAppSelector((state) => state.account.authStatus)
  const currentTeam = useAppSelector((state) => state.account.currentTeam)
  const currentTeamId = currentTeam?.id ?? null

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

  return (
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
      {showMeetings && <MeetingsDialog onClose={() => setShowMeetings(false)} />}
      {showTeamSettings && <TeamSettingsDialog onClose={() => setShowTeamSettings(false)} />}
      <Backdrop>
        <Wrapper>
          {authStatus === 'signedOut' ? (
            <SignInPanel />
          ) : authStatus === 'signedIn' && !currentTeam ? (
            <TeamPickerPanel />
          ) : showCreateRoomForm ? (
            <CustomRoomWrapper>
              <TitleWrapper>
                <IconButton className="back-button" onClick={() => setShowCreateRoomForm(false)}>
                  <ArrowBackIcon />
                </IconButton>
                <Title>Create Custom Room</Title>
              </TitleWrapper>
              <CreateRoomForm />
            </CustomRoomWrapper>
          ) : showCustomRoom ? (
            <CustomRoomWrapper>
              <TitleWrapper>
                <IconButton className="back-button" onClick={() => setShowCustomRoom(false)}>
                  <ArrowBackIcon />
                </IconButton>
                <Title>
                  Custom Rooms
                  <Tooltip
                    title="We update the results in realtime, no refresh needed!"
                    placement="top"
                  >
                    <IconButton>
                      <HelpOutlineIcon className="tip" />
                    </IconButton>
                  </Tooltip>
                </Title>
              </TitleWrapper>
              <CustomRoomTable />
              <Button
                variant="contained"
                color="secondary"
                onClick={() => setShowCreateRoomForm(true)}
              >
                Create new room
              </Button>
            </CustomRoomWrapper>
          ) : autoJoining ? (
            <ProgressBarWrapper>
              <h3>Joining room via invite link…</h3>
              <ProgressBar color="secondary" />
            </ProgressBarWrapper>
          ) : (
            <>
              <Title>Welcome to Workverse</Title>
              <TeamBar>
                <span>
                  {currentTeam?.name}
                  {currentTeam && currentTeam.role !== 'member' ? ` · ${currentTeam.role}` : ''}
                </span>
                <Button size="small" color="secondary" onClick={() => setShowTeamSettings(true)}>
                  Team settings
                </Button>
                <Button size="small" color="secondary" onClick={() => (phaserGame.scene.keys.bootstrap as Bootstrap).network.clearCurrentTeam()}>
                  Switch team
                </Button>
                <Button size="small" color="secondary" onClick={() => (phaserGame.scene.keys.bootstrap as Bootstrap).network.signOut()}>
                  Sign out
                </Button>
              </TeamBar>
              <Content>
                <img src={logo} alt="logo" />
                <Button variant="contained" color="secondary" onClick={handleConnect}>
                  Connect to public lobby
                </Button>
                <Button
                  variant="outlined"
                  color="secondary"
                  onClick={() => (lobbyJoined ? setShowCustomRoom(true) : setShowSnackbar(true))}
                >
                  Create/find custom rooms
                </Button>
                <Button
                  variant="outlined"
                  color="secondary"
                  onClick={() => (lobbyJoined ? setShowMeetings(true) : setShowSnackbar(true))}
                >
                  Scheduled meetings
                </Button>
              </Content>
            </>
          )}
        </Wrapper>
        {!lobbyJoined && authStatus !== 'signedOut' && (
          <ProgressBarWrapper>
            <h3> Connecting to server...</h3>
            <ProgressBar color="secondary" />
          </ProgressBarWrapper>
        )}
      </Backdrop>
    </>
  )
}
