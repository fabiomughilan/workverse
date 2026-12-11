import React, { useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Alert from '@mui/material/Alert'

import { quiver } from '../theme/quiver'

import { useAppSelector } from '../hooks'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { DEFAULT_MAP_ID, MAP_TEMPLATES, templateById } from '../maps/templates'

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(360px, 100%);
`

const Title = styled.h1`
  font-size: 24px;
  color: ${quiver.foreground};
  text-align: center;
  margin: 0;
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 10px;
`

const SectionTitle = styled.h2`
  font-size: 16px;
  color: ${quiver.mutedForeground};
  margin: 0;
`

const TeamList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
`

const TeamRow = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid ${quiver.border};
  color: ${quiver.foreground};

  .role {
    color: ${quiver.mutedForeground};
    font-size: 13px;
    margin-left: 8px;
  }
`

const Row = styled.div`
  display: flex;
  gap: 8px;
  align-items: flex-start;
`

const Footer = styled.div`
  display: flex;
  justify-content: center;
`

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

  return (
    <Wrapper>
      <Title>Choose a team</Title>

      {teams.length > 0 && (
        <Section>
          <SectionTitle>Your teams</SectionTitle>
          <TeamList>
            {teams.map(({ team, role }) => (
              <TeamRow key={team.id}>
                <span>
                  {team.name}
                  {role !== 'member' && <span className="role">{role}</span>}
                </span>
                <Button size="small" variant="contained" color="secondary" disabled={busy} onClick={() => openTeam(team.id)}>
                  Open
                </Button>
              </TeamRow>
            ))}
          </TeamList>
        </Section>
      )}

      {error && (
        <Alert severity="error" variant="outlined" style={{ background: '#2a1212', color: '#fca5a5' }}>
          {error}
        </Alert>
      )}

      <Section as="form" onSubmit={joinTeam}>
        <SectionTitle>Join a team</SectionTitle>
        <Row>
          <TextField
            label="Invite code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            color="secondary"
            size="small"
            fullWidth
          />
          <Button type="submit" variant="outlined" color="secondary" disabled={busy}>
            Join
          </Button>
        </Row>
      </Section>

      <Section as="form" onSubmit={createTeam}>
        <SectionTitle>Create a team</SectionTitle>
        <Row>
          <TextField
            label="Team name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            color="secondary"
            size="small"
            fullWidth
          />
          <Button type="submit" variant="outlined" color="secondary" disabled={busy}>
            Create
          </Button>
        </Row>
        <TextField
          select
          label="Map"
          value={newMapId}
          onChange={(e) => setNewMapId(e.target.value)}
          color="secondary"
          size="small"
          fullWidth
          helperText={templateById(newMapId).description}
        >
          {MAP_TEMPLATES.map((t) => (
            <MenuItem key={t.id} value={t.id}>
              {t.name}
            </MenuItem>
          ))}
        </TextField>
      </Section>

      <Footer>
        <Button size="small" color="secondary" onClick={() => network().signOut()}>
          Sign out
        </Button>
      </Footer>
    </Wrapper>
  )
}
