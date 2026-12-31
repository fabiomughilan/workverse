import React from 'react'
import styled from 'styled-components'

import { useAppSelector, useAppDispatch } from '../hooks'
import { setFocused } from '../stores/ChatStore'
import { setMessagesOpen, setActiveConversation } from '../stores/MessagesStore'
import ChatList from './chat/ChatList'
import Thread from './chat/Thread'
import { darkChat, lightChat } from './chat/skin'

const Panel = styled.div`
  ${darkChat}
  position: fixed;
  top: 16px;
  left: 16px;
  bottom: 16px;
  width: 360px;
  max-width: calc(100vw - 32px);
  /* Leaves the control bar free where the two would meet. */
  @media (max-width: 1440px) {
    bottom: calc(92px + var(--bar-room, 0px));
  }
  display: flex;
  flex-direction: column;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: 14px;
  box-shadow: 0 8px 24px -12px rgba(0, 0, 0, 0.3);
  overflow: hidden;
  z-index: 320;
`

const Embedded = styled.div`
  ${lightChat}
  --under-bar: var(--bar-room, 0px);
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
`

interface Props {
  // In the workspace the list and the conversation sit in separate columns: pane picks one.
  embedded?: boolean
  pane?: 'list' | 'conversation'
  onBack?: () => void
}

export default function MessagesPanel({ embedded = false, pane, onBack }: Props) {
  const dispatch = useAppDispatch()
  const open = useAppSelector((state) => state.messages.open)
  const conversation = useAppSelector((state) => (state.messages.activeKey ? state.messages.conversations[state.messages.activeKey] : undefined))
  const loggedIn = useAppSelector((state) => state.user.loggedIn)
  const lobbyJoined = useAppSelector((state) => state.room.lobbyJoined)

  if (embedded) {
    if (!lobbyJoined) return null
    return (
      <Embedded>
        {pane === 'list' ? <ChatList /> : conversation && <Thread key={conversation.key} conversation={conversation} onBack={onBack} />}
      </Embedded>
    )
  }

  if (!loggedIn || !open) return null

  const back = () => {
    dispatch(setActiveConversation(null))
  }
  const close = () => {
    dispatch(setMessagesOpen(false))
    dispatch(setFocused(false))
  }

  return (
    <Panel
      role="dialog"
      aria-label="Messages"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        if (conversation) back()
        else close()
      }}
    >
      {conversation ? <Thread key={conversation.key} conversation={conversation} onBack={back} onClose={close} /> : <ChatList onClose={close} />}
    </Panel>
  )
}
