import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import Adam from '../images/login/Adam_login.png'
import Ash from '../images/login/Ash_login.png'
import Lucy from '../images/login/Lucy_login.png'
import Nancy from '../images/login/Nancy_login.png'
import { useAppSelector, useAppDispatch } from '../hooks'
import { setLoggedIn, setMyJobTitle } from '../stores/UserStore'
import { quiver } from '../theme/quiver'
import DeviceButton from './DeviceButton'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import Game from '../scenes/Game'

// Fills the office pane and hides the game behind it until you join.
const Screen = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  overflow-y: auto;
  display: flex;
  background: ${quiver.background};
  color: ${quiver.foreground};
  container-type: inline-size;
`

const Layout = styled.form`
  margin: auto;
  width: 100%;
  max-width: 1240px;
  padding: 32px;
  display: grid;
  grid-template-columns: minmax(0, 1.9fr) minmax(280px, 1fr);
  gap: clamp(32px, 7cqw, 96px);
  align-items: center;

  /* The pane is narrower than the window, so its own width decides. */
  @container (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
    max-width: 480px;
    padding: 16px;
    gap: 20px;
  }
`

const Preview = styled.div`
  position: relative;
  aspect-ratio: 3 / 2;
  border-radius: 24px;
  overflow: hidden;
  background: #262626;

  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    /* Like a mirror. Others see it the right way round. */
    transform: scaleX(-1);
  }

  .camera-off {
    position: absolute;
    inset: 0 0 76px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    color: #d4d4d4;
    font-size: 18px;
  }

  .camera-off img {
    width: 96px;
    height: 144px;
    image-rendering: pixelated;
  }

  .controls {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 18px;
    display: flex;
    justify-content: center;
    gap: 8px;
  }

  @container (max-width: 760px) {
    aspect-ratio: 16 / 9;
    border-radius: 18px;

    .camera-off {
      gap: 8px;
      font-size: 15px;
    }

    .camera-off img {
      width: 48px;
      height: 72px;
    }

    .controls {
      bottom: 12px;
    }
  }
`

const DeviceMessage = styled.p`
  margin: 12px 4px 0;
  font-size: 14px;
  line-height: 1.5;
  color: #fca5a5;
`

const Details = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;

  h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 600;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .about {
    margin: -12px 0 0;
    font-size: 14px;
    line-height: 1.5;
    color: ${quiver.mutedForeground};
    overflow-wrap: anywhere;
  }

  label,
  legend {
    display: block;
    padding: 0;
    margin-bottom: 8px;
    font-size: 14px;
    font-weight: 500;
  }

  input[type='text'] {
    width: 100%;
    height: 46px;
    padding: 0 14px;
    border: 1px solid #404040;
    border-radius: 12px;
    background: ${quiver.card};
    color: inherit;
    font: inherit;
    font-size: 16px;
  }

  input[type='text']:focus-visible {
    outline: 2px solid ${quiver.ring};
    outline-offset: 1px;
  }

  input[aria-invalid='true'] {
    border-color: #f87171;
  }

  .error {
    margin: 6px 0 0;
    font-size: 13px;
    color: #fca5a5;
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: none;
    min-width: 0;
  }
`

const Characters = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;

  label {
    position: relative;
    margin: 0;
    padding: 10px 4px 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    border-radius: 12px;
    background: ${quiver.card};
    box-shadow: inset 0 0 0 1px ${quiver.border};
    color: ${quiver.mutedForeground};
    font-size: 13px;
    cursor: pointer;
  }

  label:hover {
    background: ${quiver.accent};
  }

  /* The radio covers the card, so arrow keys and screen readers work as usual. */
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  label:has(input:checked) {
    background: ${quiver.accent};
    box-shadow: inset 0 0 0 2px ${quiver.foreground};
    color: ${quiver.foreground};
  }

  label:has(input:focus-visible) {
    outline: 2px solid ${quiver.ring};
    outline-offset: 3px;
  }

  img {
    width: 48px;
    height: 72px;
    image-rendering: pixelated;
  }
`

const characters = [
  { key: 'adam', label: 'Adam', img: Adam },
  { key: 'ash', label: 'Ash', img: Ash },
  { key: 'lucy', label: 'Lucy', img: Lucy },
  { key: 'nancy', label: 'Nancy', img: Nancy },
]

// The screen before you enter the office: check your camera and mic, your name and your character.
export default function LoginDialog() {
  const dispatch = useAppDispatch()
  const savedProfile = useAppSelector((state) => state.user.savedProfile)
  const micOn = useAppSelector((state) => state.user.micOn)
  const cameraOn = useAppSelector((state) => state.user.cameraOn)
  const roomJoined = useAppSelector((state) => state.room.roomJoined)
  const roomName = useAppSelector((state) => state.room.roomName)
  const roomDescription = useAppSelector((state) => state.room.roomDescription)
  const teamName = useAppSelector((state) => state.account.currentTeam?.name)

  // Until they are changed here, the name and character are the ones used last time.
  const [typedName, setTypedName] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [firstTime] = useState(() => characters[Math.floor(Math.random() * characters.length)])
  const [nameMissing, setNameMissing] = useState(false)
  const [joining, setJoining] = useState(false)
  const [deviceMessage, setDeviceMessage] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  const game = phaserGame.scene.keys.game as Game
  const webRTC = (phaserGame.scene.keys.bootstrap as Bootstrap).network.webRTC
  const name = typedName ?? savedProfile?.name ?? ''
  const character = characters.find((c) => c.key === (picked ?? savedProfile?.avatarKey)) ?? firstTime
  // The team's shared office is called "Public Lobby" on the server. Rooms people made have their own name.
  const customRoom = roomName !== '' && roomName !== 'Public Lobby'

  useEffect(() => {
    if (cameraOn && videoRef.current && webRTC) videoRef.current.srcObject = webRTC.stream
  }, [cameraOn, webRTC])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (joining || !roomJoined) return
    const finalName = name.trim()
    if (!finalName) {
      setNameMissing(true)
      nameRef.current?.focus()
      return
    }
    setJoining(true)
    // The title is assigned by the team's owner or admin, so nobody types one here.
    const jobTitle = await game.network.loadMyJobTitle()
    game.registerKeys()
    game.myPlayer.setPlayerName(finalName)
    game.myPlayer.setPlayerTexture(character.key)
    if (jobTitle) {
      game.myPlayer.setPlayerJobTitle(jobTitle)
      game.network.updateJobTitle(jobTitle)
      dispatch(setMyJobTitle(jobTitle))
    }
    game.network.readyToConnect()
    // Save profile to Nakama storage
    game.network.saveProfile(finalName, character.key)
    dispatch(setLoggedIn(true))
  }

  return (
    <Screen>
      <Layout onSubmit={handleSubmit} noValidate>
        <div>
          <Preview>
            {cameraOn ? (
              <video ref={videoRef} autoPlay muted playsInline aria-label="Your camera preview" />
            ) : (
              <div className="camera-off">
                <img src={character.img} alt="" />
                Your camera is off
              </div>
            )}
            <div className="controls">
              <DeviceButton kind="mic" on={micOn} webRTC={webRTC} onError={setDeviceMessage} />
              <DeviceButton kind="camera" on={cameraOn} webRTC={webRTC} onError={setDeviceMessage} />
            </div>
          </Preview>
          {deviceMessage && <DeviceMessage role="alert">{deviceMessage}</DeviceMessage>}
        </div>

        <Details>
          <h1>Welcome to {customRoom ? roomName : teamName ?? 'your office'}</h1>
          {customRoom && roomDescription && <p className="about">{roomDescription}</p>}
          <div>
            <label htmlFor="join-name">Your name</label>
            <input
              ref={nameRef}
              id="join-name"
              type="text"
              autoFocus
              autoComplete="name"
              value={name}
              aria-invalid={nameMissing}
              aria-describedby={nameMissing ? 'join-name-error' : undefined}
              onChange={(e) => {
                setTypedName(e.target.value)
                setNameMissing(false)
              }}
            />
            {nameMissing && (
              <p className="error" id="join-name-error">
                Enter your name so your team knows who you are.
              </p>
            )}
          </div>
          <fieldset>
            <legend>Choose your character</legend>
            <Characters>
              {characters.map((c) => (
                <label key={c.key}>
                  <input
                    type="radio"
                    name="character"
                    value={c.key}
                    checked={c.key === character.key}
                    onChange={() => setPicked(c.key)}
                  />
                  <img src={c.img} alt="" />
                  {c.label}
                </label>
              ))}
            </Characters>
          </fieldset>
          <Button type="submit" variant="contained" color="info" size="large" fullWidth disabled={joining} sx={{ height: 46, borderRadius: '12px' }}>
            {joining ? 'Joining…' : 'Join'}
          </Button>
        </Details>
      </Layout>
    </Screen>
  )
}
