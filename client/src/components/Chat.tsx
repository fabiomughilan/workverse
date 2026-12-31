import React, { useRef, useEffect } from 'react'
import styled from 'styled-components'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import { CloseIcon } from '../icons'

import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'
import { getColorByString } from '../util'
import { useAppDispatch, useAppSelector } from '../hooks'
import { MessageType, setFocused, setShowChat } from '../stores/ChatStore'
import { setMessagesOpen } from '../stores/MessagesStore'
import Composer from './chat/Composer'
import MessageText from './chat/MessageText'
import { SIDEWAYS } from '../theme/workspace'
import { darkChat, formatted } from './chat/skin'

// ─── Styled ────────────────────────────────────────────────────────────────

const Backdrop = styled.div`
  ${darkChat}
  position: fixed;
  bottom: 16px;
  left: 0;
  height: 420px;
  width: 360px;
  max-height: 55vh;
  max-width: 100%;
  /* The control bar reaches the chat at this width, so the chat sits above it. */
  @media (max-width: 1440px) {
    bottom: calc(92px + var(--bar-room, 0px));
  }
  /* Phones: leaves room for a video tile above the chat. */
  @media (max-width: 760px) {
    max-height: 38vh;
  }
  /* A phone held sideways: from the top of the office down to the control bar. */
  @media ${SIDEWAYS} {
    top: 8px;
    bottom: 84px;
    height: auto;
    max-height: none;
  }
  display: flex;
  flex-direction: column;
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

const AuthorName = styled.span`
  font-size: 12px;
  font-weight: 700;
  color: #d4d4d4;
`

const Timestamp = styled.span`
  font-size: 10px;
  color: #a3a3a3;
`

const Words = styled.div`
  ${formatted}
  font-size: 13px;
  color: #fafafa;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;

  a {
    color: var(--c-link);
  }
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
              <AuthorName>{author}</AuthorName>
              <Timestamp>{formatTime(createdAt)}</Timestamp>
            </AuthorRow>
          )}
          <Words>
            <MessageText text={content} names={[]} myName="" />
          </Words>
        </MessageBody>
      </MessageGroup>
    )
  }
  return els
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function Chat() {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const chatMessages = useAppSelector((state) => state.chat.chatMessages)
  const focused = useAppSelector((state) => state.chat.focused)
  const showChat = useAppSelector((state) => state.chat.showChat)
  const messagesOpen = useAppSelector((state) => state.messages.open)
  const dispatch = useAppDispatch()
  const game = phaserGame.scene.keys.game as Game

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      ;(document.activeElement as HTMLElement | null)?.blur()
      dispatch(setShowChat(false))
    }
  }

  const send = async (text: string) => {
    game.network.addChatMessage(text.trim())
    game.myPlayer.updateDialogBubble(text.trim())
    // Back to walking, once the Enter that sent this has done its work.
    setTimeout(() => (document.activeElement as HTMLElement | null)?.blur())
    return true
  }

  useEffect(() => {
    // Other text boxes set `focused` too, to stop the keys walking. Leave the keyboard with them.
    if (!focused || !showChat || document.activeElement?.matches('input, textarea')) return
    // The Enter that opened this must not type a new line in it.
    const timer = setTimeout(() => panelRef.current?.querySelector('textarea')?.focus())
    return () => clearTimeout(timer)
  }, [focused, showChat])

  // This panel and Messages share the left side, so opening one closes the other.
  useEffect(() => {
    if (messagesOpen) dispatch(setShowChat(false))
  }, [messagesOpen, dispatch])
  useEffect(() => {
    if (showChat) dispatch(setMessagesOpen(false))
  }, [showChat, dispatch])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, showChat])

  // The control bar has the button that opens it.
  if (!showChat) return null

  return (
    <Backdrop>
      <Panel ref={panelRef} onKeyDown={handleKeyDown}>
        <ChatHeader>
          <span className="title">Office chat</span>
          <IconButton size="small" aria-label="Close" onClick={() => dispatch(setShowChat(false))}>
            <CloseIcon sx={{ fontSize: 16, color: '#737373' }} />
          </IconButton>
        </ChatHeader>

        <MessagesArea>
          {renderMessages(chatMessages as any)}
          <div ref={messagesEndRef} />
        </MessagesArea>

        <Composer
          conversationKey="office"
          placeholder="Message everyone in the office"
          mentionable={[]}
          replying={null}
          editing={null}
          onCancel={() => {}}
          onEditLast={() => {}}
          onSend={send}
        />
      </Panel>
    </Backdrop>
  )
}
