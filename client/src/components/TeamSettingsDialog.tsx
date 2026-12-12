import React, { ReactNode, useEffect, useState } from 'react'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Chip from '@mui/material/Chip'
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
import TeamSpaceBuilder from './TeamSpaceBuilder'
import { getAvatarString, getColorByString } from '../util'

interface Props {
  onClose: () => void
  embedded?: boolean
}

const ROLE_LABEL: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' }

// One setting on the page: its name and a short line on the left, the control on the right.
function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) auto' }, alignItems: 'center', py: 2.5, borderTop: 1, borderColor: 'divider' }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2">{title}</Typography>
        {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}
      </Box>
      <Box>{children}</Box>
    </Box>
  )
}

export default function TeamSettingsDialog({ onClose, embedded = false }: Props) {
  const currentTeam = useAppSelector((state) => state.account.currentTeam)
  const teamEntry = useAppSelector((state) => state.account.teams.find((t) => t.team.id === state.account.currentTeam?.id))
  const myUserId = useAppSelector((state) => state.user.sessionId)
  const [members, setMembers] = useState<TeamMember[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [builderOpen, setBuilderOpen] = useState(false)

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

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode)
      setNotice('Invite code copied.')
    } catch {
      setError('Could not copy. Select the code and copy it yourself.')
    }
  }
  const gridCols = 'minmax(0, 1fr) 6.5rem auto'

  const content = (
    <Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}

      {canInvite && (
        <Section title="Team space" description="Design your own office from the game's furniture. Use it by choosing Team space under Office map.">
          <Button size="small" color="inherit" disabled={busy} onClick={() => setBuilderOpen(true)}>
            Open the builder
          </Button>
        </Section>
      )}

      {canInvite && (
        <Section title="Invite code" description="People join with this code. A new code replaces the old one.">
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ fontFamily: 'monospace', fontSize: 16, letterSpacing: 2, px: 1.5, py: 0.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              {inviteCode || 'Not available'}
            </Box>
            <Button size="small" color="inherit" disabled={!inviteCode || busy} onClick={copyCode}>
              Copy
            </Button>
            <Button size="small" color="inherit" disabled={busy} onClick={resetCode}>
              New code
            </Button>
          </Stack>
        </Section>
      )}

      {canInvite && (
        <Section title="Office map" description={templateById(currentTeam?.mapId).description}>
          <TextField
            select
            size="small"
            value={templateById(currentTeam?.mapId).id}
            onChange={(e) => changeMap(e.target.value)}
            disabled={busy}
            color="secondary"
            sx={{ minWidth: 220 }}
          >
            {MAP_TEMPLATES.map((t) => (
              <MenuItem key={t.id} value={t.id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
        </Section>
      )}

      <Box sx={{ pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
          Members{members.length ? ` · ${members.length}` : ''}
        </Typography>
        {members.length === 0 && <Typography variant="body2" color="text.secondary">Loading members…</Typography>}
        {members.map((m) => (
          <Box
            key={m.userId}
            sx={{ display: 'grid', gridTemplateColumns: gridCols, alignItems: 'center', gap: 2, py: 1.25, borderTop: 1, borderColor: 'divider' }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
              <Avatar sx={{ width: 28, height: 28, fontSize: 12, fontWeight: 600, bgcolor: getColorByString(m.name), color: '#fff' }}>
                {getAvatarString(m.name || '?')}
              </Avatar>
              <Typography variant="body2" noWrap>
                {m.name}
                {m.userId === myUserId ? ' (you)' : ''}
              </Typography>
            </Stack>
            <Chip
              size="small"
              label={ROLE_LABEL[m.role] ?? m.role}
              color={m.role === 'owner' ? 'primary' : 'default'}
              variant={m.role === 'member' ? 'outlined' : 'filled'}
              sx={{ justifySelf: 'start' }}
            />
            {actionsFor(m) ?? <Box />}
          </Box>
        ))}
      </Box>
    </Stack>
  )

  const builder = builderOpen ? (
    <TeamSpaceBuilder teamId={teamId} teamName={currentTeam?.name ?? 'Team'} onClose={() => setBuilderOpen(false)} />
  ) : null

  // In the workspace the shell's heading names the page, so no title is repeated here.
  if (embedded) {
    return (
      <Box sx={{ p: 3, maxWidth: 760, height: '100%', overflowY: 'auto' }}>
        {content}
        {builder}
      </Box>
    )
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="team-settings-title">
      <DialogTitle id="team-settings-title">{currentTeam?.name ?? 'Team'} settings</DialogTitle>
      <DialogContent>{content}</DialogContent>
      {builder}
      <DialogActions>
        <Button onClick={onClose} color="secondary">Close</Button>
      </DialogActions>
    </Dialog>
  )
}
