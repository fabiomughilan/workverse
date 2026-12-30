import React, { useState } from 'react'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'

import { PlayerStatus, STATUS_CONFIG } from '../../../types/PlayerStatus'
import { useAppSelector } from '../hooks'
import { gameScene, useGameKeysOff } from '../utils/people'
import { formatClock, nextTimeAt, noteLabel, STATUS_TEXT_MAX } from '../utils/status'

const IDEAS: { text: string; status: PlayerStatus }[] = [
  { text: 'Lunch', status: PlayerStatus.AWAY },
  { text: 'Focusing', status: PlayerStatus.BUSY },
  { text: 'Short break', status: PlayerStatus.AWAY },
  { text: 'On a client call', status: PlayerStatus.BUSY },
]

const MINUTE = 60 * 1000
const LENGTHS = [15, 30, 60, 120]

// Sets a status with a short note and an optional end time, such as "Lunch until 1:30 PM".
export default function StatusDialog({ onClose }: { onClose: () => void }) {
  const myStatus = useAppSelector((s) => s.user.myStatus)
  const myNote = useAppSelector((s) => s.user.myStatusNote)
  const hasNote = noteLabel(myNote) !== ''
  const [status, setStatus] = useState(myStatus)
  const [text, setText] = useState(hasNote ? myNote.text : '')
  const [ends, setEnds] = useState(hasNote && myNote.until ? 'keep' : 'never')
  const [time, setTime] = useState('')
  const [timeError, setTimeError] = useState(false)
  useGameKeysOff(true)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (ends === 'time' && !time) {
      setTimeError(true)
      return
    }
    let until = 0
    if (ends === 'keep') until = myNote.until
    else if (ends === 'time') until = nextTimeAt(time)
    else if (ends !== 'never') until = Date.now() + Number(ends) * MINUTE
    gameScene().network.chooseStatus({ status, note: { text: text.trim(), until } })
    onClose()
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" slotProps={{ paper: { component: 'form', onSubmit: save } as object }}>
      <DialogTitle>Set your status</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            autoFocus
            label="What are you doing?"
            value={text}
            onChange={(e) => setText(e.target.value)}
            slotProps={{ htmlInput: { maxLength: STATUS_TEXT_MAX } }}
          />
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
            {IDEAS.map((idea) => (
              <Chip
                key={idea.text}
                label={idea.text}
                variant="outlined"
                onClick={() => {
                  setText(idea.text)
                  setStatus(idea.status)
                }}
              />
            ))}
          </Stack>
          <TextField select label="Show me as" value={status} onChange={(e) => setStatus(e.target.value as PlayerStatus)}>
            {Object.values(PlayerStatus).map((s) => (
              <MenuItem key={s} value={s}>
                {STATUS_CONFIG[s].label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Ends"
            value={ends}
            onChange={(e) => {
              setEnds(e.target.value)
              setTimeError(false)
            }}
            helperText="When it ends, you go back to Available."
          >
            <MenuItem value="never">When I change it</MenuItem>
            {hasNote && myNote.until > 0 && <MenuItem value="keep">At {formatClock(myNote.until)}</MenuItem>}
            {LENGTHS.map((min) => (
              <MenuItem key={min} value={String(min)}>
                {min < 60 ? `In ${min} minutes` : `In ${min / 60} hour${min > 60 ? 's' : ''}`}
              </MenuItem>
            ))}
            <MenuItem value="time">At a time I choose</MenuItem>
          </TextField>
          {ends === 'time' && (
            <TextField
              type="time"
              label="End time"
              value={time}
              onChange={(e) => {
                setTime(e.target.value)
                setTimeError(false)
              }}
              error={timeError}
              helperText={timeError ? 'Choose a time for your status to end.' : undefined}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained">
          Save status
        </Button>
      </DialogActions>
    </Dialog>
  )
}
