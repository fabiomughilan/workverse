import React, { useRef, useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { ws } from '../theme/workspace'

const Form = styled.form`
  display: grid;
  gap: 18px;

  .hint {
    margin: 0;
    color: ${ws.inkSoft};
  }
`

const MIN_PASSWORD = 8

export default function SignInPanel() {
  const [mode, setMode] = useState<'signIn' | 'create'>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  const creating = mode === 'create'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const noEmail = !email.trim()
    const shortPassword = password.length < MIN_PASSWORD
    setEmailError(noEmail ? 'Enter your email address.' : null)
    setPasswordError(shortPassword ? `Passwords have at least ${MIN_PASSWORD} characters.` : null)
    if (noEmail) return emailRef.current?.focus()
    if (shortPassword) return passwordRef.current?.focus()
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

  const switchMode = () => {
    setMode(creating ? 'signIn' : 'create')
    setError(null)
    setEmailError(null)
    setPasswordError(null)
  }

  return (
    <>
      <h1>{creating ? 'Get your desk.' : 'Come on in.'}</h1>
      <Form onSubmit={submit} noValidate>
        <p className="hint">Use the email address you want your team to see.</p>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setEmailError(null)
          }}
          error={!!emailError}
          helperText={emailError}
          inputRef={emailRef}
          fullWidth
          autoFocus
        />
        <TextField
          label="Password"
          type="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setPasswordError(null)
          }}
          error={!!passwordError}
          helperText={passwordError ?? (creating ? `At least ${MIN_PASSWORD} characters` : undefined)}
          inputRef={passwordRef}
          fullWidth
        />
        <Button type="submit" variant="contained" size="large" fullWidth disabled={busy} sx={{ mt: 0.5 }}>
          {creating ? (busy ? 'Creating your account…' : 'Create account') : busy ? 'Signing in…' : 'Sign in'}
        </Button>
        <Button type="button" onClick={switchMode} disabled={busy} sx={{ justifySelf: 'start', px: 0 }}>
          {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </Button>
      </Form>
    </>
  )
}
