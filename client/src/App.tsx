import React, { useState } from 'react'
import styled from 'styled-components'

import { useAppSelector } from './hooks'

import RoomSelectionDialog from './components/RoomSelectionDialog'
import LoginDialog from './components/LoginDialog'
import ComputerDialog from './components/ComputerDialog'
import WhiteboardDialog from './components/WhiteboardDialog'
import NearbyTalk from './components/NearbyTalk'
import IncomingCall from './components/IncomingCall'
import OutgoingCall from './components/OutgoingCall'
import Chat from './components/Chat'
import ControlBar from './components/ControlBar'
import MobileVirtualJoystick from './components/MobileVirtualJoystick'
import MeetingCard from './components/MeetingCard'
import MeetingScreen from './components/MeetingScreen'
import ConnectionNotice from './components/ConnectionNotice'
import ToastNotifications from './components/ToastNotifications'
import PlayerCard from './components/PlayerCard'
import PeopleSearch from './components/PeopleSearch'
import WavePrompts from './components/WavePrompts'
import ZoomButtons from './components/ZoomButtons'
import DeskPrompt from './components/DeskPrompt'
import KeyHints from './components/KeyHints'
import TeamSidebar from './components/TeamSidebar'
import MessagesPanel from './components/MessagesPanel'

const Backdrop = styled.div`
  position: absolute;
  height: 100%;
  width: 100%;
`

// Everything that asks for attention, one under the other at the top of the office.
const Prompts = styled.div`
  position: fixed;
  top: 16px;
  left: 12px;
  right: 12px;
  z-index: 950;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
`

// The in-game UI. It is rendered inside the office pane of the workspace shell
// (see RoomSelectionDialog), so the workspace stays on screen while you are in the room.
function OfficeOverlays() {
  const loggedIn = useAppSelector((state) => state.user.loggedIn)
  const computerDialogOpen = useAppSelector((state) => state.computer.computerDialogOpen)
  const whiteboardDialogOpen = useAppSelector((state) => state.whiteboard.whiteboardDialogOpen)

  const inMeeting = useAppSelector((state) => state.meeting.room !== null)

  const [peopleOpen, setPeopleOpen] = useState(false)

  if (inMeeting) return <MeetingScreen />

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
        <MobileVirtualJoystick />
      </>
    )
  }

  return (
    <>
      {ui}
      <PlayerCard />
      <ControlBar callOnly={computerDialogOpen || whiteboardDialogOpen} />
      {!computerDialogOpen && !whiteboardDialogOpen && (
        <>
          <TeamSidebar open={peopleOpen} setOpen={setPeopleOpen} />
          <MessagesPanel />
          <Prompts>
            {loggedIn && <MeetingCard />}
            <NearbyTalk />
            <IncomingCall />
            <OutgoingCall />
            <WavePrompts />
          </Prompts>
          {loggedIn && <ZoomButtons />}
          {loggedIn && <DeskPrompt />}
          {loggedIn && <KeyHints besidePanel={peopleOpen} />}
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
      <ToastNotifications />
      <ConnectionNotice />
    </Backdrop>
  )
}

export default App
