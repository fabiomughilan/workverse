import React, { useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'

import { quiver } from '../theme/quiver'
import { ShinyText } from '../theme/aura'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: min(340px, 100%);
`

const Title = styled.h1`
  font-size: 1.625rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: ${quiver.foreground};
  text-align: center;
  margin: 0;
`

const Hint = styled.p`
  color: ${quiver.mutedForeground};
  font-size: 14px;
  margin: 0;
  text-align: center;
`

const SwitchMode = styled.button`
  background: none;
  border: none;
  color: ${quiver.foreground};
  cursor: pointer;
  font: inherit;
  padding: 0;
  text-decoration: underline;
  align-self: center;
`

export default function SignInPanel() {
  const [mode, setMode] = useState<'signIn' | 'create'>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const creating = mode === 'create'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError('Enter your email address.')
      return
    }
    if (password.length < 8) {
      setError('Use a password of at least 8 characters.')
      return
    }
    setBusy(true)
    try {
      const bootstrap = phaserGame.scene.keys.bootstrap as Bootstrap
      await bootstrap.network.signIn(email.trim(), password, creating)
    } catch {
      setError(
        creating
          ? 'Could not create the account. Try a different email address.'
          : 'Sign-in failed. Check your email and password, then try again.'
      )
      setBusy(false)
    }
  }

  return (
    <Form onSubmit={submit} noValidate>
      <Title>{creating ? 'Create your account' : <>Sign in to <ShinyText>Workverse</ShinyText></>}</Title>
      <Hint>Use the email address you want your team to see.</Hint>
      {error && (
        <Alert severity="error" variant="outlined" style={{ background: '#2a1212', color: '#fca5a5' }}>
          {error}
        </Alert>
      )}
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        color="secondary"
        fullWidth
        autoFocus
      />
      <TextField
        label="Password"
        type="password"
        autoComplete={creating ? 'new-password' : 'current-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        helperText={creating ? 'At least 8 characters' : undefined}
        color="secondary"
        fullWidth
      />
      <Button type="submit" variant="contained" color="secondary" disabled={busy}>
        {creating ? 'Create account' : 'Sign in'}
      </Button>
      <SwitchMode type="button" onClick={() => { setError(null); setMode(creating ? 'signIn' : 'create') }}>
        {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </SwitchMode>
    </Form>
  )
}
