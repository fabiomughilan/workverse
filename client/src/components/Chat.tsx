import React, { useRef, useState, useEffect } from 'react'
import styled from 'styled-components'
import Fab from '@mui/material/Fab'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Badge from '@mui/material/Badge'
import InsertEmoticonIcon from '@mui/icons-material/InsertEmoticon'
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutlined'
import CloseIcon from '@mui/icons-material/Close'
import data from '@emoji-mart/data'
import Picker from '@emoji-mart/react'

import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'
import { getColorByString } from '../util'
import { useAppDispatch, useAppSelector } from '../hooks'
import { MessageType, setFocused, setShowChat, clearUnread } from '../stores/ChatStore'

// ─── Styled ────────────────────────────────────────────────────────────────

const Backdrop = styled.div`
  position: fixed;
  bottom: 60px;
  left: 0;
  height: 420px;
  width: 360px;
  max-height: 55vh;
  max-width: 100%;
  /* The call bar moves up at this width, so the chat stays above it. */
  @media (max-width: 1280px) {
    bottom: 138px;
    max-height: 45vh;
  }
  /* Phones: leaves room for a video tile above the chat. */
  @media (max-width: 760px) {
    max-height: 38vh;
  }
  display: flex;
  flex-direction: column;
  /* The frame keeps its size when the chat is closed, so clicks go through it to the office. */
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  margin: 0 12px;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5);
  background: #141414;
  border: 1px solid #262626;
`

const ChatHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: rgba(20, 20, 20, 0.85);
  backdrop-filter: blur(4px);
  border-bottom: 1px solid #262626;

  .title {
    color: #fafafa;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.3px;
  }
`

const MessagesArea = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 10px 0 4px;
  scroll-behavior: smooth;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-thumb { background: #333333; border-radius: 4px; }
`

const MessageGroup = styled.div`
  display: flex;
  gap: 8px;
  padding: 4px 12px;
  margin: 2px 0;
  border-radius: 8px;
  transition: background 0.15s;

  &:hover { background: rgba(255, 255, 255, 0.04); }
`

const AuthorDot = styled.div<{ color: string }>`
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: ${(p) => p.color};
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  margin-top: 2px;
`

const EmptyDot = styled.div`
  width: 28px;
  flex-shrink: 0;
`

const MessageBody = styled.div`
  flex: 1;
  min-width: 0;
`

const AuthorRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 1px;
`

const AuthorName = styled.span<{ color: string }>`
  font-size: 12px;
  font-weight: 700;
  color: ${(p) => p.color};
`

const Timestamp = styled.span`
  font-size: 10px;
  color: #a3a3a3;
`

const MessageText = styled.p`
  margin: 0;
  font-size: 13px;
  color: #fafafa;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
`

const NoticeText = styled.p`
  margin: 0;
  font-size: 11px;
  color: #a3a3a3;
  font-style: italic;
  line-height: 1.4;
  text-align: center;
  padding: 2px 0;
`

const InputWrapper = styled.form`
  display: flex;
  align-items: center;
  padding: 8px 10px;
  border-top: 1px solid #262626;
  gap: 4px;
`

const StyledInput = styled(InputBase)`
  flex: 1;
  font-size: 13px;

  input {
    padding: 6px 10px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    color: #fafafa;
    border: 1px solid #262626;

    &::placeholder { color: #a3a3a3; }
    &:focus { border-color: #2563eb; }
  }
`

const EmojiPickerWrapper = styled.div`
  position: absolute;
  bottom: 56px;
  left: 12px;
  z-index: 999;
`

const FabWrapper = styled.div`
  position: absolute;
  bottom: 0;
  left: 16px;
`

// ─── Helpers ────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.slice(0, 2).toUpperCase()
}

function formatTime(ts: number) {
  return new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: true }).format(ts)
}

// ─── Message rendering ───────────────────────────────────────────────────────

type MsgEntry = { messageType: MessageType; chatMessage: { author: string; content: string; createdAt: number } }

function renderMessages(entries: MsgEntry[]) {
  const els: React.ReactNode[] = []
  let prevAuthor = ''

  for (let i = 0; i < entries.length; i++) {
    const { messageType, chatMessage } = entries[i]
    const { author, content, createdAt } = chatMessage

    if (messageType !== MessageType.REGULAR_MESSAGE) {
      prevAuthor = ''
      els.push(
        <MessageGroup key={i}>
          <EmptyDot />
          <MessageBody>
            <NoticeText>{author} {content}</NoticeText>
          </MessageBody>
        </MessageGroup>
      )
      continue
    }

    const isFirst = author !== prevAuthor
    prevAuthor = author
    const color = getColorByString(author)

    els.push(
      <MessageGroup key={i}>
        {isFirst ? (
          <Tooltip title={author} placement="right">
            <AuthorDot color={color}>{initials(author)}</AuthorDot>
          </Tooltip>
        ) : (
          <EmptyDot />
        )}
        <MessageBody>
          {isFirst && (
            <AuthorRow>
              <AuthorName color={color}>{author}</AuthorName>
              <Timestamp>{formatTime(createdAt)}</Timestamp>
            </AuthorRow>
          )}
          <MessageText>{content}</MessageText>
        </MessageBody>
      </MessageGroup>
    )
  }
  return els
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function Chat() {
  const [inputValue, setInputValue] = useState('')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [readyToSubmit, setReadyToSubmit] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const chatMessages = useAppSelector((state) => state.chat.chatMessages)
  const focused = useAppSelector((state) => state.chat.focused)
  const showChat = useAppSelector((state) => state.chat.showChat)
  const unreadCount = useAppSelector((state) => state.chat.unreadCount)
  const dispatch = useAppDispatch()
  const game = phaserGame.scene.keys.game as Game

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      inputRef.current?.blur()
      dispatch(setShowChat(false))
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!readyToSubmit) { setReadyToSubmit(true); return }
    inputRef.current?.blur()
    const val = inputValue.trim()
    setInputValue('')
    if (val) {
      game.network.addChatMessage(val)
      game.myPlayer.updateDialogBubble(val)
    }
  }

  useEffect(() => {
    if (focused) inputRef.current?.focus()
  }, [focused])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, showChat])

  if (!showChat) {
    return (
      <Backdrop>
        <FabWrapper>
          <Tooltip title="Open chat (Enter)" placement="right">
            <Badge badgeContent={unreadCount} color="error" max={99}>
              <Fab
                color="secondary"
                size="medium"
                onClick={() => {
                  dispatch(setShowChat(true))
                  dispatch(setFocused(true))
                  dispatch(clearUnread())
                }}
              >
                <ChatBubbleOutlineIcon />
              </Fab>
            </Badge>
          </Tooltip>
        </FabWrapper>
      </Backdrop>
    )
  }

  return (
    <Backdrop>
      <Panel>
        <ChatHeader>
          <span className="title">💬 Office Chat</span>
          <IconButton size="small" onClick={() => dispatch(setShowChat(false))}>
            <CloseIcon sx={{ fontSize: 16, color: '#737373' }} />
          </IconButton>
        </ChatHeader>

        <MessagesArea>
          {renderMessages(chatMessages as any)}
          <div ref={messagesEndRef} />
          {showEmojiPicker && (
            <EmojiPickerWrapper>
              <Picker
                data={data}
                theme="dark"
                onEmojiSelect={(emoji: { native: string }) => {
                  setInputValue((v) => v + emoji.native)
                  setShowEmojiPicker(false)
                  dispatch(setFocused(true))
                }}
              />
            </EmojiPickerWrapper>
          )}
        </MessagesArea>

        <InputWrapper onSubmit={handleSubmit}>
          <StyledInput
            inputRef={inputRef}
            autoFocus={focused}
            fullWidth
            placeholder="Message… (Enter to send)"
            value={inputValue}
            onKeyDown={handleKeyDown}
            onChange={(e) => setInputValue(e.target.value)}
            onFocus={() => {
              if (!focused) { dispatch(setFocused(true)); setReadyToSubmit(true) }
            }}
            onBlur={() => {
              dispatch(setFocused(false))
              setReadyToSubmit(false)
            }}
          />
          <IconButton size="small" onClick={() => setShowEmojiPicker((v) => !v)}>
            <InsertEmoticonIcon sx={{ fontSize: 18, color: showEmojiPicker ? '#fafafa' : '#737373' }} />
          </IconButton>
        </InputWrapper>
      </Panel>
    </Backdrop>
  )
}
