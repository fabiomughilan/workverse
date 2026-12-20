import React, { ReactNode, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppDispatch } from '../hooks'
import { ensureConversation, setActiveConversation } from '../stores/MessagesStore'
import type { TeamMember } from '../services/Network'
import { getAvatarString, getColorByString } from '../util'

const ROLE_LABEL: Record<TeamMember['role'], string> = { owner: 'Owner', admin: 'Admin', member: 'Member' }
const PHOTO_SIZE = 96
const MAX_PICTURE_BYTES = 10 * 1024 * 1024

function network() {
  return (phaserGame.scene.keys.bootstrap as Bootstrap).network
}

// Scales and crops a picture to a small square JPEG, so the photo stays light to send.
async function squarePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = PHOTO_SIZE
  canvas.height = PHOTO_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not read that picture.')
  const scale = Math.max(PHOTO_SIZE / bitmap.width, PHOTO_SIZE / bitmap.height)
  const w = bitmap.width * scale
  const h = bitmap.height * scale
  ctx.drawImage(bitmap, (PHOTO_SIZE - w) / 2, (PHOTO_SIZE - h) / 2, w, h)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}

interface Props {
  teamId: string
  members: TeamMember[]
  myUserId: string
  myRole: TeamMember['role']
  busy: boolean
  renderActions: (m: TeamMember) => ReactNode
  onChanged: () => Promise<void>
  onOpenChat?: () => void
}

export default function TeamDirectory({ teamId, members, myUserId, myRole, busy, renderActions, onChanged, onOpenChat }: Props) {
  const dispatch = useAppDispatch()
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'people' | 'chart'>('people')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const canEdit = myRole === 'owner' || myRole === 'admin'
  const me = members.find((m) => m.userId === myUserId)
  const selected = members.find((m) => m.userId === selectedId) ?? null

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) => [m.name, m.jobTitle, m.managerName].some((v) => v.toLowerCase().includes(q)))
  }, [members, query])

  // Org chart: people with no manager in the team are at the top, and each person's reports sit under them.
  const chartRows = useMemo(() => {
    const ids = new Set(members.map((m) => m.userId))
    const rows: { member: TeamMember; depth: number }[] = []
    const seen = new Set<string>()
    const visit = (m: TeamMember, depth: number) => {
      if (seen.has(m.userId)) return
      seen.add(m.userId)
      rows.push({ member: m, depth })
      members.filter((r) => r.managerId === m.userId).forEach((r) => visit(r, depth + 1))
    }
    members.filter((m) => !m.managerId || !ids.has(m.managerId)).forEach((m) => visit(m, 0))
    return rows
  }, [members])

  const rows = view === 'chart' && !query.trim()
    ? chartRows
    : matches.map((member) => ({ member, depth: 0 }))

  const startDirectMessage = (contact: TeamMember) => {
    const info = { key: `dm:${contact.userId}`, kind: 'dm' as const, title: contact.name, target: contact.userId }
    dispatch(ensureConversation(info))
    dispatch(setActiveConversation(info.key))
    network().openConversation(info)
    onOpenChat?.()
  }

  const done = async (message: string) => {
    setError(null)
    setNotice(message)
    await onChanged()
  }
  const fail = (e: unknown, fallback: string) => {
    setNotice(null)
    setError(e instanceof Error ? e.message : fallback)
  }

  return (
    <Stack spacing={2}>
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}

      {me && (
        <YourPhoto
          me={me}
          onSaved={(message) => done(message)}
          onFailed={(e) => fail(e, 'Could not save your photo.')}
        />
      )}

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Typography variant="subtitle2">Directory{members.length ? ` · ${members.length}` : ''}</Typography>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant={view === 'people' ? 'contained' : 'text'} color={view === 'people' ? 'secondary' : 'inherit'} onClick={() => setView('people')}>
            People
          </Button>
          <Button size="small" variant={view === 'chart' ? 'contained' : 'text'} color={view === 'chart' ? 'secondary' : 'inherit'} onClick={() => setView('chart')}>
            Org chart
          </Button>
        </Stack>
      </Stack>

      <TextField
        size="small"
        fullWidth
        placeholder="Search by name, job title or manager"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        slotProps={{ htmlInput: { 'aria-label': 'Search the team directory' } }}
      />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, maxHeight: 420, overflowY: 'auto' }}>
          {rows.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No one matches that search.</Typography>
          )}
          {rows.map(({ member, depth }) => (
            <Box
              key={member.userId}
              component="button"
              type="button"
              onClick={() => setSelectedId(member.userId)}
              aria-pressed={selected?.userId === member.userId}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                width: '100%',
                textAlign: 'left',
                font: 'inherit',
                color: 'text.primary',
                bgcolor: selected?.userId === member.userId ? 'action.selected' : 'transparent',
                border: 0,
                borderTop: 1,
                borderColor: 'divider',
                py: 1,
                pr: 1.5,
                pl: 1.5 + depth * 2.5,
                cursor: 'pointer',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Avatar src={member.photo || undefined} sx={{ width: 32, height: 32, fontSize: 13, bgcolor: getColorByString(member.name) }}>
                {getAvatarString(member.name || '?')}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                  {member.name}{member.userId === myUserId ? ' (you)' : ''}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {member.jobTitle || ROLE_LABEL[member.role]}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>

        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, minHeight: 200 }}>
          {!selected && (
            <Typography variant="body2" color="text.secondary">
              Choose someone to see their job title, manager and direct reports.
            </Typography>
          )}
          {selected && (
            <MemberDetail
              key={selected.userId}
              teamId={teamId}
              member={selected}
              members={members}
              isMe={selected.userId === myUserId}
              canEdit={canEdit}
              busy={busy}
              renderActions={renderActions}
              onMessage={() => startDirectMessage(selected)}
              onSaved={(message) => done(message)}
              onFailed={(e) => fail(e, 'Could not save those details.')}
            />
          )}
        </Box>
      </Box>
    </Stack>
  )
}

interface DetailProps {
  teamId: string
  member: TeamMember
  members: TeamMember[]
  isMe: boolean
  canEdit: boolean
  busy: boolean
  renderActions: (m: TeamMember) => ReactNode
  onMessage: () => void
  onSaved: (message: string) => Promise<void>
  onFailed: (e: unknown) => void
}

function MemberDetail({ teamId, member, members, isMe, canEdit, busy, renderActions, onMessage, onSaved, onFailed }: DetailProps) {
  const [title, setTitle] = useState(member.jobTitle)
  const [manager, setManager] = useState(member.managerId)
  const [saving, setSaving] = useState(false)
  const reports = members.filter((r) => r.managerId === member.userId)
  const managerChoices = members.filter((m) => m.userId !== member.userId)
  const dirty = title.trim() !== member.jobTitle || manager !== member.managerId

  const save = async () => {
    setSaving(true)
    try {
      await network().updateMemberDetails(teamId, member.userId, { jobTitle: title.trim(), managerId: manager })
      await onSaved(`Saved ${member.name}'s details.`)
    } catch (e) {
      onFailed(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Avatar src={member.photo || undefined} sx={{ width: 56, height: 56, fontSize: 20, bgcolor: getColorByString(member.name) }}>
          {getAvatarString(member.name || '?')}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" noWrap sx={{ fontWeight: 600 }}>
            {member.name}{isMe ? ' (you)' : ''}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {member.jobTitle || 'No job title yet'}
          </Typography>
          <Chip size="small" label={ROLE_LABEL[member.role]} variant={member.role === 'member' ? 'outlined' : 'filled'} sx={{ mt: 0.5 }} />
        </Box>
      </Stack>

      <Typography variant="body2">
        <strong>Reports to:</strong> {member.managerName || 'No manager'}
      </Typography>
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>Direct reports · {reports.length}</Typography>
        {reports.length === 0 && <Typography variant="body2" color="text.secondary">None</Typography>}
        {reports.map((r) => (
          <Typography key={r.userId} variant="body2">{r.name}</Typography>
        ))}
      </Box>

      {!isMe && (
        <Button size="small" variant="outlined" color="inherit" onClick={onMessage} sx={{ alignSelf: 'flex-start' }}>
          Message {member.name}
        </Button>
      )}

      {canEdit && (
        <Stack spacing={1.5} sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <TextField
            size="small"
            label="Job title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={saving || busy}
            slotProps={{ htmlInput: { maxLength: 80 } }}
            helperText="Shown to the team. Only owners and admins change it."
          />
          <TextField
            select
            size="small"
            label="Reports to"
            value={manager}
            onChange={(e) => setManager(e.target.value)}
            disabled={saving || busy}
          >
            <MenuItem value="">No manager</MenuItem>
            {managerChoices.map((m) => (
              <MenuItem key={m.userId} value={m.userId}>{m.name}</MenuItem>
            ))}
          </TextField>
          <Button size="small" variant="contained" color="secondary" disabled={!dirty || saving || busy} onClick={save} sx={{ alignSelf: 'flex-start' }}>
            Save details
          </Button>
        </Stack>
      )}

      {!isMe && renderActions(member)}
    </Stack>
  )
}

interface PhotoProps {
  me: TeamMember
  onSaved: (message: string) => Promise<void>
  onFailed: (e: unknown) => void
}

function YourPhoto({ me, onSaved, onFailed }: PhotoProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [working, setWorking] = useState(false)

  const pick = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      onFailed(new Error('Choose a picture file.'))
      return
    }
    if (file.size > MAX_PICTURE_BYTES) {
      onFailed(new Error('That picture is over 10 MB. Choose a smaller one.'))
      return
    }
    setWorking(true)
    try {
      await network().savePhoto(await squarePhoto(file))
      await onSaved('Your photo is saved.')
    } catch (e) {
      onFailed(e)
    } finally {
      setWorking(false)
    }
  }

  const remove = async () => {
    setWorking(true)
    try {
      await network().savePhoto('')
      await onSaved('Your photo was removed.')
    } catch (e) {
      onFailed(e)
    } finally {
      setWorking(false)
    }
  }

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <Avatar src={me.photo || undefined} sx={{ width: 48, height: 48, fontSize: 16, bgcolor: getColorByString(me.name) }}>
        {getAvatarString(me.name || '?')}
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>Your photo</Typography>
        <Typography variant="caption" color="text.secondary">Teammates see it in the directory.</Typography>
      </Box>
      <Button size="small" color="inherit" disabled={working} onClick={() => inputRef.current?.click()}>
        {me.photo ? 'Change photo' : 'Add photo'}
      </Button>
      {me.photo && (
        <Button size="small" color="inherit" disabled={working} onClick={remove}>Remove</Button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        aria-label="Choose a profile photo"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void pick(file)
        }}
      />
    </Stack>
  )
}
