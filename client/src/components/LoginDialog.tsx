import React, { useState, useEffect } from 'react'
import styled from 'styled-components'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Avatar from '@mui/material/Avatar'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import ArrowRightIcon from '@mui/icons-material/ArrowRight'

import { Swiper, SwiperSlide } from 'swiper/react'
import { Navigation } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/navigation'

import Adam from '../images/login/Adam_login.png'
import Ash from '../images/login/Ash_login.png'
import Lucy from '../images/login/Lucy_login.png'
import Nancy from '../images/login/Nancy_login.png'
import { useAppSelector, useAppDispatch } from '../hooks'
import { setLoggedIn, setMyJobTitle } from '../stores/UserStore'
import { getAvatarString, getColorByString } from '../util'

import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'

// The join card on the Aura glass treatment: dark, translucent, with a bright rim.
const Wrapper = styled.form`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #fafafa;
  background: rgba(12, 12, 12, 0.88);
  backdrop-filter: blur(18px) saturate(1.2);
  border-radius: 20px;
  padding: 36px 48px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12), 0 24px 64px rgba(0, 0, 0, 0.55);
  max-width: calc(100vw - 32px);

  @media (max-width: 640px) {
    padding: 24px 20px;
    top: calc(50% - 20px);
    max-height: calc(100vh - 260px);
    overflow-y: auto;
  }
`

const Title = styled.p`
  margin: 5px;
  font-size: 20px;
  color: #a3a3a3;
  text-align: center;
`

const RoomName = styled.div`
  max-width: 500px;
  max-height: 120px;
  overflow-wrap: anywhere;
  overflow-y: auto;
  display: flex;
  gap: 10px;
  justify-content: center;
  align-items: center;

  h3 {
    font-size: 24px;
    font-weight: 600;
    color: #fafafa;
  }
`

const RoomDescription = styled.div`
  max-width: 500px;
  max-height: 150px;
  overflow-wrap: anywhere;
  overflow-y: auto;
  font-size: 16px;
  color: #a3a3a3;
  display: flex;
  justify-content: center;
`

const SubTitle = styled.h3`
  width: 160px;
  font-size: 16px;
  font-weight: 600;
  color: #fafafa;
  text-align: center;
`

const Content = styled.div`
  display: flex;
  margin: 36px 0;

  @media (max-width: 640px) {
    flex-direction: column;
    align-items: center;
    margin: 24px 0;
  }
`

const Left = styled.div`
  margin-right: 48px;

  --swiper-navigation-size: 24px;
  --swiper-navigation-color: #fafafa;

  @media (max-width: 640px) {
    margin-right: 0;
  }

  .swiper {
    width: 160px;
    height: 220px;
    border-radius: 8px;
    overflow: hidden;
  }

  .swiper-slide {
    width: 160px;
    height: 220px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid #262626;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .swiper-slide img {
    display: block;
    width: 95px;
    height: 136px;
    object-fit: contain;
  }
`

const Right = styled.div`
  width: 300px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
`

const Bottom = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
`

const Warning = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
`

const avatars = [
  { name: 'adam', img: Adam },
  { name: 'ash', img: Ash },
  { name: 'lucy', img: Lucy },
  { name: 'nancy', img: Nancy },
]

for (let i = avatars.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1))
  ;[avatars[i], avatars[j]] = [avatars[j], avatars[i]]
}

export default function LoginDialog() {
  const [name, setName] = useState<string>('')
  const [jobTitle, setJobTitle] = useState<string>('')
  const [avatarIndex, setAvatarIndex] = useState<number>(0)
  const [nameFieldEmpty, setNameFieldEmpty] = useState<boolean>(false)
  const dispatch = useAppDispatch()
  const videoConnected = useAppSelector((state) => state.user.videoConnected)
  const roomJoined = useAppSelector((state) => state.room.roomJoined)
  const roomName = useAppSelector((state) => state.room.roomName)
  const roomDescription = useAppSelector((state) => state.room.roomDescription)
  const savedProfile = useAppSelector((state) => state.user.savedProfile)
  const game = phaserGame.scene.keys.game as Game

  // Auto-fill from saved profile
  useEffect(() => {
    if (savedProfile?.name && !name) setName(savedProfile.name)
    if (savedProfile?.jobTitle && !jobTitle) setJobTitle(savedProfile.jobTitle)
  }, [savedProfile])

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (name === '') {
      setNameFieldEmpty(true)
    } else if (roomJoined) {
      const avatarKey = avatars[avatarIndex].name
      game.registerKeys()
      game.myPlayer.setPlayerName(name)
      game.myPlayer.setPlayerTexture(avatarKey)
      if (jobTitle) {
        game.myPlayer.setPlayerJobTitle(jobTitle)
        game.network.updateJobTitle(jobTitle)
        dispatch(setMyJobTitle(jobTitle))
      }
      game.network.readyToConnect()
      // Save profile to Nakama storage
      game.network.saveProfile(name, jobTitle, avatarKey)
      dispatch(setLoggedIn(true))
    }
  }

  return (
    <Wrapper onSubmit={handleSubmit}>
      <Title>Joining</Title>
      <RoomName>
        <Avatar style={{ background: getColorByString(roomName) }}>
          {getAvatarString(roomName)}
        </Avatar>
        <h3>{roomName}</h3>
      </RoomName>
      <RoomDescription>
        <ArrowRightIcon /> {roomDescription}
      </RoomDescription>
      <Content>
        <Left>
          <SubTitle>Select an avatar</SubTitle>
          <Swiper
            modules={[Navigation]}
            navigation
            spaceBetween={0}
            slidesPerView={1}
            onSlideChange={(swiper) => setAvatarIndex(swiper.activeIndex)}
          >
            {avatars.map((avatar) => (
              <SwiperSlide key={avatar.name}>
                <img src={avatar.img} alt={avatar.name} />
              </SwiperSlide>
            ))}
          </Swiper>
        </Left>
        <Right>
          <TextField
            autoFocus
            fullWidth
            label="Name"
            variant="outlined"
            color="secondary"
            value={name}
            error={nameFieldEmpty}
            helperText={nameFieldEmpty && 'Name is required'}
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
          />
          <TextField
            fullWidth
            label="Job Title (optional)"
            variant="outlined"
            color="secondary"
            value={jobTitle}
            placeholder="e.g. Frontend Engineer"
            onInput={(e) => setJobTitle((e.target as HTMLInputElement).value)}
          />
          {!videoConnected && (
            <Warning>
              <Alert variant="outlined" severity="warning">
                <AlertTitle>Warning</AlertTitle>
                No webcam/mic connected - <strong>connect one for best experience!</strong>
              </Alert>
              <Button variant="outlined" color="secondary" onClick={() => game.network.webRTC?.getUserMedia()}>
                Connect Webcam
              </Button>
            </Warning>
          )}
          {videoConnected && (
            <Warning>
              <Alert variant="outlined">Webcam connected!</Alert>
            </Warning>
          )}
        </Right>
      </Content>
      <Bottom>
        <Button variant="contained" color="secondary" size="large" type="submit">
          Join
        </Button>
      </Bottom>
    </Wrapper>
  )
}
