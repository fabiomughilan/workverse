import React from 'react'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'

import { useAppDispatch } from '../hooks'
import { ensureConversation, setActiveConversation, setMessagesOpen } from '../stores/MessagesStore'
import { PlayerStatus } from '../../../types/PlayerStatus'
import { gameScene, Person } from '../utils/people'

interface Props {
  person: Person
  onDone: () => void
}

// What you can do with someone in the office. Used by the person card and people search.
export default function PersonActions({ person, onDone }: Props) {
  const dispatch = useAppDispatch()
  const doNotDisturb = person.status === PlayerStatus.DND

  const run = (action: () => void) => () => {
    action()
    onDone()
  }

  const chat = () => {
    const info = { key: `dm:${person.userId}`, kind: 'dm' as const, title: person.name, target: person.userId }
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    dispatch(setMessagesOpen(true))
    gameScene().network.openConversation(info)
  }

  return (
    <div>
      <Stack direction="row" spacing={0.75} sx={{ '& .MuiButton-root': { px: 1.5, minWidth: 0, whiteSpace: 'nowrap' } }}>
        <Button size="small" variant="contained" disabled={doNotDisturb} onClick={run(() => gameScene().network.wave(person.id))}>
          Wave
        </Button>
        <Button size="small" variant="outlined" disabled={doNotDisturb} onClick={run(() => gameScene().walkToPlayer(person.id))}>
          Walk over
        </Button>
        <Button
          size="small"
          variant="outlined"
          disabled={doNotDisturb}
          onClick={run(() => gameScene().network.webRTC?.startCallWith(person.userId))}
        >
          Call
        </Button>
        <Button size="small" variant="outlined" onClick={run(chat)}>
          Chat
        </Button>
      </Stack>
      {doNotDisturb && (
        <div style={{ marginTop: 6, fontSize: 12, color: '#a3a3a3' }}>
          {person.name} has Do Not Disturb on, so you can only chat.
        </div>
      )}
    </div>
  )
}
