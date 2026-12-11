import React, { useEffect, useState } from 'react'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Alert from '@mui/material/Alert'
import Divider from '@mui/material/Divider'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppSelector } from '../hooks'
import { MeetingItem, buildInviteUrl, downloadIcs } from '../utils/meetings'

const DURATIONS = [15, 30, 60, 90]

function formatWhen(ms: number) {
  return new Date(ms).toLocaleString([], {
    weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function toLocalInput(ms: number) {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface Props {
  onClose: () => void
}

export default function MeetingsDialog({ onClose, embedded = false }: Props & { embedded?: boolean }) {
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const myRole = useAppSelector((state) => state.account.currentTeam?.role ?? 'member')
  // Organizers, and team owners and admins, can cancel a meeting.
  const canCancel = (m: MeetingItem) => m.createdBy === myUserId || myRole === 'owner' || myRole === 'admin'
  const [meetings, setMeetings] = useState<MeetingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [when, setWhen] = useState(toLocalInput(Date.now() + 60 * 60000))
  const [durationMin, setDurationMin] = useState(30)
  const [saving, setSaving] = useState(false)

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network

  const refresh = async () => {
    try {
      setMeetings(await network().listMeetings())
      setError(null)
    } catch {
      setError('Could not load meetings. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startsAt = new Date(when).getTime()
  const canSave = title.trim().length > 0 && Number.isFinite(startsAt) && startsAt > Date.now() && !saving

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const created = await network().createMeeting({
        title: title.trim(), description: description.trim(), startsAt, durationMin,
      })
      setTitle('')
      setDescription('')
      setShowForm(false)
      setNotice(`"${created.title}" is scheduled. Copy its invite link to share it.`)
      await refresh()
    } catch (e: any) {
      setError(e?.message ?? 'Could not schedule the meeting.')
    } finally {
      setSaving(false)
    }
  }

  const join = async (meeting: MeetingItem) => {
    setError(null)
    try {
      await network().joinMeeting(meeting.id)
      ;(phaserGame.scene.keys.bootstrap as Bootstrap).launchGame()
      onClose()
    } catch (e: any) {
      setError(e?.message ?? 'Could not join the meeting.')
      refresh()
    }
  }

  const copyInvite = async (meeting: MeetingItem) => {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(meeting.id))
      setNotice(`Invite link for "${meeting.title}" copied.`)
    } catch {
      setError('Could not copy the link. Copy it from the address bar after opening the meeting.')
    }
  }

  const cancel = async (meeting: MeetingItem) => {
    setError(null)
    try {
      await network().cancelMeeting(meeting.id)
      setNotice(`"${meeting.title}" was cancelled.`)
      await refresh()
    } catch (e: any) {
      setError(e?.message ?? 'Could not cancel the meeting.')
    }
  }

  const content = (
    <>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {notice && !error && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}

        {loading && <Typography color="text.secondary">Loading meetings…</Typography>}
        {!loading && meetings.length === 0 && (
          <Typography color="text.secondary">No upcoming meetings yet.</Typography>
        )}

        <Stack spacing={2} divider={<Divider flexItem />}>
          {meetings.map((m) => (
            <Stack key={m.id} spacing={1}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{m.title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {formatWhen(m.startsAt)} · {m.durationMin} min · organized by {m.createdByName}
              </Typography>
              {m.description && <Typography variant="body2">{m.description}</Typography>}
              <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                <Button size="small" variant="contained" color="secondary" onClick={() => join(m)}>
                  Join
                </Button>
                <Button size="small" variant="outlined" color="secondary" onClick={() => copyInvite(m)}>
                  Copy invite link
                </Button>
                <Button size="small" variant="outlined" color="secondary" onClick={() => downloadIcs(m)}>
                  Add to calendar
                </Button>
                {canCancel(m) && (
                  <Button size="small" color="error" onClick={() => cancel(m)}>
                    Cancel meeting
                  </Button>
                )}
              </Stack>
            </Stack>
          ))}
        </Stack>

        <Divider sx={{ my: 2 }} />

        {!showForm ? (
          <Button variant="outlined" color="secondary" onClick={() => setShowForm(true)}>
            Schedule a meeting
          </Button>
        ) : (
          <Stack spacing={2}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>New meeting</Typography>
            <TextField
              label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              slotProps={{ htmlInput: { maxLength: 80 } }}
              fullWidth
              autoFocus
            />
            <TextField
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              fullWidth
            />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Starts"
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                error={Number.isFinite(startsAt) && startsAt <= Date.now()}
                helperText={Number.isFinite(startsAt) && startsAt <= Date.now() ? 'Pick a time in the future' : ' '}
                fullWidth
              />
              <TextField
                select
                label="Duration"
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                sx={{ minWidth: 140 }}
              >
                {DURATIONS.map((d) => (
                  <MenuItem key={d} value={d}>{d} min</MenuItem>
                ))}
              </TextField>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
              <Button onClick={() => setShowForm(false)}>Cancel</Button>
              <Button variant="contained" color="secondary" disabled={!canSave} onClick={save}>
                {saving ? 'Scheduling…' : 'Schedule'}
              </Button>
            </Stack>
          </Stack>
        )}
    </>
  )

  if (embedded) {
    return (
      <Box sx={{ p: 3, height: '100%', overflowY: 'auto', maxWidth: 720 }}>
        <Typography variant="h5" sx={{ mb: 2, fontWeight: 600 }}>Scheduled meetings</Typography>
        {content}
      </Box>
    )
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="meetings-title">
      <DialogTitle id="meetings-title">Scheduled meetings</DialogTitle>
      <DialogContent dividers>{content}</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}
