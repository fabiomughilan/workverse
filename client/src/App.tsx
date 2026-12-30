import React from 'react'
import styled from 'styled-components'

import { useAppSelector } from './hooks'

import RoomSelectionDialog from './components/RoomSelectionDialog'
import LoginDialog from './components/LoginDialog'
import ComputerDialog from './components/ComputerDialog'
import WhiteboardDialog from './components/WhiteboardDialog'
import NearbyTalk from './components/NearbyTalk'
import IncomingCall from './components/IncomingCall'
import OutgoingCall from './components/OutgoingCall'
import VideoConnectionDialog from './components/VideoConnectionDialog'
import Chat from './components/Chat'
import HelperButtonGroup from './components/HelperButtonGroup'
import MobileVirtualJoystick from './components/MobileVirtualJoystick'
import StatusBar from './components/StatusBar'
import ZoneBanner from './components/ZoneBanner'
import ToastNotifications from './components/ToastNotifications'
import PlayerCard from './components/PlayerCard'
import PeopleSearch from './components/PeopleSearch'
import WavePrompts from './components/WavePrompts'
import TeamSidebar from './components/TeamSidebar'
import MessagesPanel from './components/MessagesPanel'

const Backdrop = styled.div`
  position: absolute;
  height: 100%;
  width: 100%;
`

// The in-game UI. It is rendered inside the office pane of the workspace shell
// (see RoomSelectionDialog), so the workspace stays on screen while you are in the room.
function OfficeOverlays() {
  const loggedIn = useAppSelector((state) => state.user.loggedIn)
  const computerDialogOpen = useAppSelector((state) => state.computer.computerDialogOpen)
  const whiteboardDialogOpen = useAppSelector((state) => state.whiteboard.whiteboardDialogOpen)
  const videoConnected = useAppSelector((state) => state.user.videoConnected)

  let ui: React.ReactElement
  if (!loggedIn) {
    ui = <LoginDialog />
  } else if (computerDialogOpen) {
    ui = <ComputerDialog />
  } else if (whiteboardDialogOpen) {
    ui = <WhiteboardDialog />
  } else {
    ui = (
      <>
        <Chat />
        {!videoConnected && <VideoConnectionDialog />}
        <MobileVirtualJoystick />
      </>
    )
  }

  return (
    <>
      {ui}
      <ToastNotifications />
      <PlayerCard />
      {!computerDialogOpen && !whiteboardDialogOpen && (
        <>
          <HelperButtonGroup />
          <StatusBar />
          <ZoneBanner />
          <TeamSidebar />
          <MessagesPanel />
          <NearbyTalk />
          <IncomingCall />
          <OutgoingCall />
          <WavePrompts />
          {loggedIn && <PeopleSearch />}
        </>
      )}
    </>
  )
}

function App() {
  const roomJoined = useAppSelector((state) => state.room.roomJoined)

  return (
    <Backdrop>
      <RoomSelectionDialog officeContent={roomJoined ? <OfficeOverlays /> : undefined} />
    </Backdrop>
  )
}

export default App
