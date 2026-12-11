import React, { useEffect, useState } from 'react'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Divider from '@mui/material/Divider'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppSelector } from '../hooks'
import type { TeamMember } from '../services/Network'
import { MAP_TEMPLATES, templateById } from '../maps/templates'

interface Props {
  onClose: () => void
  embedded?: boolean
}

const ROLE_LABEL: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' }

export default function TeamSettingsDialog({ onClose, embedded = false }: Props) {
  const currentTeam = useAppSelector((state) => state.account.currentTeam)
  const teamEntry = useAppSelector((state) => state.account.teams.find((t) => t.team.id === state.account.currentTeam?.id))
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const [members, setMembers] = useState<TeamMember[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network
  const teamId = currentTeam?.id ?? ''
  const myRole = currentTeam?.role ?? 'member'
  const canInvite = myRole === 'owner' || myRole === 'admin'
  const isOwner = myRole === 'owner'
  const inviteCode = teamEntry?.team.inviteCode ?? ''

  const refresh = async () => {
    try {
      setMembers(await network().listTeamMembers(teamId))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load members.')
    }
  }

  useEffect(() => {
    refresh()
    // Load once for the team that is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId])

  // Runs a change, then reloads members. Shows the error if the server refuses it.
  const act = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice(done)
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const changeMap = (mapId: string) => {
    const name = templateById(mapId).name
    return act(() => network().setTeamMap(teamId, mapId), `Map saved as ${name}. The office uses it once everyone has left the current room.`)
  }

  const resetCode = () =>
    act(() => network().resetInviteCode(teamId), 'A new invite code is ready. The old code no longer works.')

  const promote = (m: TeamMember) =>
    act(() => network().setMemberRole(teamId, m.userId, 'admin'), `${m.name} is now an admin.`)

  const demote = (m: TeamMember) =>
    act(() => network().setMemberRole(teamId, m.userId, 'member'), `${m.name} is now a member.`)

  const remove = (m: TeamMember) => {
    if (!window.confirm(`Remove ${m.name} from ${currentTeam?.name ?? 'this team'}?`)) return
    act(() => network().removeMember(teamId, m.userId), `${m.name} was removed.`)
  }

  // Owners manage everyone except themselves. Admins can remove plain members only.
  const actionsFor = (m: TeamMember) => {
    if (m.userId === myUserId || m.role === 'owner') return null
    if (isOwner) {
      return (
        <Stack direction="row" spacing={1}>
          {m.role === 'member' ? (
            <Button size="small" color="secondary" disabled={busy} onClick={() => promote(m)}>Make admin</Button>
          ) : (
            <Button size="small" color="secondary" disabled={busy} onClick={() => demote(m)}>Remove admin</Button>
          )}
          <Button size="small" color="error" disabled={busy} onClick={() => remove(m)}>Remove</Button>
        </Stack>
      )
    }
    if (canInvite && m.role === 'member') {
      return (
        <Button size="small" color="error" disabled={busy} onClick={() => remove(m)}>Remove</Button>
      )
    }
    return null
  }

  const content = (
    <>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}

          {canInvite && (
            <>
              <Typography variant="subtitle2">Office map</Typography>
              <TextField
                select
                size="small"
                value={templateById(currentTeam?.mapId).id}
                onChange={(e) => changeMap(e.target.value)}
                disabled={busy}
                color="secondary"
                helperText={templateById(currentTeam?.mapId).description}
                sx={{ maxWidth: 320 }}
              >
                {MAP_TEMPLATES.map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name}
                  </MenuItem>
                ))}
              </TextField>
              <Divider />

              <Typography variant="subtitle2">Invite code</Typography>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 18, letterSpacing: 2 }}>
                {inviteCode || 'Not available'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Share this code so people can join {currentTeam?.name}.
              </Typography>
              <Button variant="outlined" color="secondary" disabled={busy} onClick={resetCode} sx={{ alignSelf: 'flex-start' }}>
                Create a new code
              </Button>
              <Divider />
            </>
          )}

          <Typography variant="subtitle2">Members</Typography>
          {members.length === 0 && <Typography variant="body2">Loading members…</Typography>}
          {members.length > 0 && (
          <Stack sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
          {members.map((m, i) => (
            <Stack
              key={m.userId}
              direction="row"
              spacing={2}
              sx={{ alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.25, borderTop: i === 0 ? 0 : 1, borderColor: 'divider' }}
            >
              <Typography variant="body2">
                {m.name}
                {m.userId === myUserId ? ' (you)' : ''}
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                  {ROLE_LABEL[m.role] ?? m.role}
                </Typography>
              </Typography>
              {actionsFor(m)}
            </Stack>
          ))}
          </Stack>
          )}
        </Stack>
    </>
  )

  if (embedded) {
    return (
      <Box sx={{ p: 2, height: '100%', overflowY: 'auto' }}>
        <Typography variant="h6" sx={{ mb: 2 }}>{currentTeam?.name ?? 'Team'} settings</Typography>
        {content}
      </Box>
    )
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="team-settings-title">
      <DialogTitle id="team-settings-title">{currentTeam?.name ?? 'Team'} settings</DialogTitle>
      <DialogContent>{content}</DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">Close</Button>
      </DialogActions>
    </Dialog>
  )
}
