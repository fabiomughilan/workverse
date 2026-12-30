import React, { useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Alert from '@mui/material/Alert'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'

import { Face, ws } from '../theme/workspace'
import { useAppSelector } from '../hooks'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { DEFAULT_MAP_ID, MAP_TEMPLATES, templateById } from '../maps/templates'

const Section = styled.section`
  display: grid;
  gap: 12px;
  padding: 24px 0;
  border-top: 1px solid ${ws.line};

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.03em;
  }
`

const TeamList = styled.ul`
  list-style: none;
  margin: 18px 0 28px;
  padding: 0;
  display: grid;
  gap: 10px;
`

const TeamButton = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 60px;
  padding: 8px 14px;
  border: 2px solid rgb(18 38 43 / 0.25);
  border-radius: 8px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: ${ws.ink};
  }

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .name {
    flex: 1;
    min-width: 0;
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  .role {
    color: ${ws.inkSoft};
    font-size: 14px;
  }
`

const Row = styled.div`
  display: flex;
  gap: 8px;
  align-items: flex-end;
`

const ROLE_LABEL: Record<string, string> = { owner: 'Owner', admin: 'Admin' }

function messageOf(e: unknown): string {
  if (e instanceof Error && e.message) return e.message
  return 'Something went wrong. Try again.'
}

export default function TeamPickerPanel() {
  const teams = useAppSelector((state) => state.account.teams)
  const [newName, setNewName] = useState('')
  const [newMapId, setNewMapId] = useState(DEFAULT_MAP_ID)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const network = () => (phaserGame.scene.keys.bootstrap as Bootstrap).network

  // Runs an action that ends with the chosen team selected. The picker unmounts once a team is set.
  const run = async (action: () => Promise<void>) => {
    setError(null)
    setBusy(true)
    try {
      await action()
    } catch (e) {
      setError(messageOf(e))
      setBusy(false)
    }
  }

  const openTeam = (teamId: string) => run(() => network().selectTeam(teamId))

  const createTeam = (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) {
      setError('Name your team first.')
      return
    }
    run(async () => {
      const { team } = await network().createTeam(name, newMapId)
      await network().selectTeam(team.id)
    })
  }

  const joinTeam = (e: React.FormEvent) => {
    e.preventDefault()
    const invite = code.trim()
    if (!invite) {
      setError('Enter the invite code from your team admin.')
      return
    }
    run(async () => {
      const team = await network().joinTeam(invite)
      await network().selectTeam(team.id)
    })
  }

  const hasTeams = teams.length > 0

  return (
    <>
      <h1>{hasTeams ? 'Pick a team.' : 'Find your team.'}</h1>

      {hasTeams && (
        <TeamList aria-label="Your teams">
          {teams.map(({ team, role }) => (
            <li key={team.id}>
              <TeamButton type="button" disabled={busy} onClick={() => openTeam(team.id)}>
                <Face name={team.name} size={36} />
                <span className="name">{team.name}</span>
                {ROLE_LABEL[role] && <span className="role">{ROLE_LABEL[role]}</span>}
                <ArrowForwardIcon fontSize="small" aria-hidden="true" />
              </TeamButton>
            </li>
          ))}
        </TeamList>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Section as="form" onSubmit={joinTeam} noValidate>
        <h2>Join a team</h2>
        <Row>
          <TextField label="Invite code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" fullWidth />
          <Button type="submit" variant="outlined" disabled={busy} sx={{ minHeight: 52, flex: 'none' }}>
            Join
          </Button>
        </Row>
      </Section>

      <Section as="form" onSubmit={createTeam} noValidate>
        <h2>Start a team</h2>
        <TextField label="Team name" value={newName} onChange={(e) => setNewName(e.target.value)} autoComplete="off" fullWidth />
        <TextField
          select
          label="Office map"
          value={newMapId}
          onChange={(e) => setNewMapId(e.target.value)}
          fullWidth
          helperText={templateById(newMapId).description}
        >
          {MAP_TEMPLATES.map((t) => (
            <MenuItem key={t.id} value={t.id}>
              {t.name}
            </MenuItem>
          ))}
        </TextField>
        {/* With no team yet, starting one is the main thing to do here. */}
        <Button type="submit" variant={hasTeams ? 'outlined' : 'contained'} size={hasTeams ? 'medium' : 'large'} disabled={busy}>
          Create team
        </Button>
      </Section>

      <Button onClick={() => network().signOut()} sx={{ px: 0 }}>
        Sign out
      </Button>
    </>
  )
}
