import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { CloseIcon } from '../icons'

import { useAppSelector, useAppDispatch } from '../hooks'
import { closeWhiteboardDialog } from '../stores/WhiteboardStore'

const Backdrop = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  padding: 16px 180px calc(16px + var(--bar-room, 0px)) 16px;
  z-index: 1000;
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

// The title and close control sit in their own row above the board, so the board never covers them.
const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  padding: 14px 12px 14px 20px;
  border-bottom: 1px solid #f0f0f0;
`

const TitleBlock = styled.div`
  flex: 1;
  min-width: 0;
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
  height: 36px;
  padding: 0 12px 0 12px;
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

const Board = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 12px;
  border: 1px solid #e5e5e5;
  border-radius: 12px;
  overflow: hidden;
  background: #ffffff;

  iframe {
    display: block;
    width: 100%;
    height: 100%;
    border: 0;
  }
`

const Loading = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #667085;
  background: #ffffff;
`

export default function WhiteboardDialog() {
  const whiteboardUrl = useAppSelector((state) => state.whiteboard.whiteboardUrl)
  const dispatch = useAppDispatch()
  const [loaded, setLoaded] = useState(false)

  const close = () => dispatch(closeWhiteboardDialog())

  // A new board URL starts loading again.
  useEffect(() => {
    setLoaded(false)
  }, [whiteboardUrl])

  // Escape closes the board too, so the dialog can always be left from the keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch(closeWhiteboardDialog())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  return (
    <Backdrop>
      <Wrapper>
        <Header>
          <TitleBlock>
            <Title>Whiteboard</Title>
            <Subtitle>Sketch ideas here. Press Esc to close.</Subtitle>
          </TitleBlock>
          <CloseButton type="button" aria-label="close dialog" onClick={close}>
            <CloseIcon fontSize="small" />
            Close
            <Kbd>Esc</Kbd>
          </CloseButton>
        </Header>
        {whiteboardUrl && (
          <Board>
            {!loaded && <Loading role="status">Loading whiteboard…</Loading>}
            <iframe title="white board" src={whiteboardUrl} onLoad={() => setLoaded(true)} />
          </Board>
        )}
      </Wrapper>
    </Backdrop>
  )
}
