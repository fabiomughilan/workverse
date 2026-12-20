import React, { useEffect } from 'react'
import styled from 'styled-components'
import CloseIcon from '@mui/icons-material/Close'
import ScreenShareIcon from '@mui/icons-material/ScreenShare'
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'

import { useAppSelector, useAppDispatch } from '../hooks'
import { closeComputerDialog } from '../stores/ComputerStore'

import Video from './Video'

const Backdrop = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  padding: 16px 180px 16px 16px;
`

const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  background: #ffffff;
  border: 1px solid #e5e5e5;
  border-radius: 16px;
  color: #0a0a0a;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  box-shadow: 0 8px 24px -12px rgba(0, 0, 0, 0.12);
`

const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  padding: 14px 12px 14px 20px;
  border-bottom: 1px solid #f0f0f0;
`

const TitleBlock = styled.div`
  flex: 1 1 220px;
  min-width: 0;
`

// Status, share and close stay together on the right, and never shrink out of view.
const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
`

const Title = styled.h2`
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
`

const Subtitle = styled.p`
  margin: 2px 0 0;
  font-size: 13px;
  color: #667085;
`

const CloseButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  height: 36px;
  padding: 0 12px;
  border: 1px solid #d0d5dd;
  border-radius: 999px;
  background: #ffffff;
  color: #0a0a0a;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: #f2f4f7;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`

const Kbd = styled.kbd`
  margin-left: 4px;
  padding: 0 6px;
  height: 20px;
  line-height: 18px;
  border: 1px solid #d0d5dd;
  border-bottom-width: 2px;
  border-radius: 6px;
  background: #ffffff;
  color: #475467;
  font-family: inherit;
  font-size: 12px;
`

const StatusChip = styled.span<{ $live: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  background: ${(p) => (p.$live ? '#ecfdf3' : '#f2f4f7')};
  color: ${(p) => (p.$live ? '#067647' : '#475467')};

  &::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${(p) => (p.$live ? '#12b76a' : '#98a2b3')};
  }
`

const ShareButton = styled.button<{ $stop?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$stop ? '#fecdca' : '#0a0a0a')};
  background: ${(p) => (p.$stop ? '#fef3f2' : '#0a0a0a')};
  color: ${(p) => (p.$stop ? '#b42318' : '#ffffff')};
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: ${(p) => (p.$stop ? '#fee4e2' : '#262626')};
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  svg {
    width: 18px;
    height: 18px;
  }
`

const Body = styled.div`
  flex: 1;
  min-height: 0;
  padding: 16px;
  overflow: auto;
`

const VideoGrid = styled.div`
  display: grid;
  gap: 12px;
  align-content: start;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));

  .video-container {
    position: relative;
    aspect-ratio: 16 / 9;
    background: #0a0a0a;
    border-radius: 12px;
    overflow: hidden;

    video {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      object-fit: contain;
    }

    .player-name {
      position: absolute;
      left: 10px;
      bottom: 10px;
      max-width: calc(100% - 20px);
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.92);
      color: #0a0a0a;
      font-size: 12px;
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
`

const EmptyState = styled.div`
  height: 100%;
  min-height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  color: #475467;
`

const EmptyIcon = styled.div`
  width: 56px;
  height: 56px;
  margin-bottom: 6px;
  border-radius: 50%;
  background: #f2f4f7;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475467;

  svg {
    width: 28px;
    height: 28px;
  }
`

const EmptyTitle = styled.p`
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #0a0a0a;
`

const EmptyText = styled.p`
  margin: 0;
  max-width: 340px;
  font-size: 14px;
  line-height: 1.5;
`

function VideoContainer({ playerName, stream }) {
  return (
    <div className="video-container">
      <Video srcObject={stream} autoPlay></Video>
      {playerName && <div className="player-name">{playerName}</div>}
    </div>
  )
}

export default function ComputerDialog() {
  const dispatch = useAppDispatch()
  const playerNameMap = useAppSelector((state) => state.user.playerNameMap)
  const shareScreenManager = useAppSelector((state) => state.computer.shareScreenManager)
  const myStream = useAppSelector((state) => state.computer.myStream)
  const peerStreams = useAppSelector((state) => state.computer.peerStreams)

  const sharing = Boolean(shareScreenManager?.myStream)
  const hasStreams = Boolean(myStream) || peerStreams.size > 0
  const close = () => dispatch(closeComputerDialog())

  // Escape closes the dialog too, so it can always be left from the keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch(closeComputerDialog())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  return (
    <Backdrop>
      <Wrapper>
        <Header>
          <TitleBlock>
            <Title>Screen share</Title>
            <Subtitle>
              {sharing
                ? 'People at this computer can see your screen.'
                : 'Share your screen with people at this computer.'}
            </Subtitle>
          </TitleBlock>
          <Actions>
          <StatusChip $live={sharing}>{sharing ? 'Live' : 'Not sharing'}</StatusChip>
          {sharing ? (
            <ShareButton type="button" $stop onClick={() => shareScreenManager?.stopScreenShare()}>
              <StopScreenShareIcon />
              Stop sharing
            </ShareButton>
          ) : (
            <ShareButton type="button" onClick={() => shareScreenManager?.startScreenShare()}>
              <ScreenShareIcon />
              Share screen
            </ShareButton>
          )}
          <CloseButton type="button" aria-label="close dialog" onClick={close}>
            <CloseIcon fontSize="small" />
            Close
            <Kbd>Esc</Kbd>
          </CloseButton>
          </Actions>
        </Header>

        <Body>
          {hasStreams ? (
            <VideoGrid>
              {myStream && <VideoContainer stream={myStream} playerName="You" />}
              {[...peerStreams.entries()].map(([id, { stream }]) => {
                const playerName = playerNameMap.get(id)
                return <VideoContainer key={id} playerName={playerName} stream={stream} />
              })}
            </VideoGrid>
          ) : (
            <EmptyState>
              <EmptyIcon>
                <ScreenShareIcon />
              </EmptyIcon>
              <EmptyTitle>Nobody is sharing yet</EmptyTitle>
              <EmptyText>When someone shares their screen, it appears here.</EmptyText>
            </EmptyState>
          )}
        </Body>
      </Wrapper>
    </Backdrop>
  )
}
