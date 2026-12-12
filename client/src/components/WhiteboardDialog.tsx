import React, { useEffect } from 'react'
import styled from 'styled-components'
import CloseIcon from '@mui/icons-material/Close'

import { useAppSelector, useAppDispatch } from '../hooks'
import { closeWhiteboardDialog } from '../stores/WhiteboardStore'

const Backdrop = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  padding: 16px 180px 16px 16px;
  width: 100%;
  height: 100%;
  z-index: 1000;
`
const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  background: #ffffff;
  border-radius: 16px;
  padding: 16px;
  color: #0a0a0a;
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: max-content;
`

// The close control sits in its own row above the board, so the board never covers it.
const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  margin-bottom: 12px;
`

const Title = styled.span`
  font-size: 15px;
  font-weight: 600;
`

const CloseButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid #d0d5dd;
  border-radius: 999px;
  background: #ffffff;
  color: #0a0a0a;
  font: inherit;
  font-size: 14px;
  cursor: pointer;

  &:hover {
    background: #f2f4f7;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`

const WhiteboardWrapper = styled.div`
  flex: 1;
  border-radius: 25px;
  overflow: hidden;
  margin-right: 25px;

  iframe {
    width: 100%;
    height: 100%;
    background: #fff;
  }
`

export default function WhiteboardDialog() {
  const whiteboardUrl = useAppSelector((state) => state.whiteboard.whiteboardUrl)
  const dispatch = useAppDispatch()

  const close = () => dispatch(closeWhiteboardDialog())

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
          <Title>Whiteboard</Title>
          <CloseButton type="button" aria-label="close dialog" onClick={close}>
            <CloseIcon fontSize="small" />
            Close
          </CloseButton>
        </Header>
        {whiteboardUrl && (
          <WhiteboardWrapper>
            <iframe title="white board" src={whiteboardUrl} />
          </WhiteboardWrapper>
        )}
      </Wrapper>
    </Backdrop>
  )
}
