import React, { useState } from 'react'
import styled from 'styled-components'
import Tooltip from '@mui/material/Tooltip'
import LinkIcon from '@mui/icons-material/Link'
import CheckIcon from '@mui/icons-material/Check'

import { useAppSelector } from '../hooks'

const Btn = styled.button`
  position: fixed;
  bottom: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  border: 2px solid #a3a3a3;
  border-radius: 20px;
  padding: 6px 14px;
  color: #525252;
  font-size: 13px;
  font-family: Arial, sans-serif;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0,0,0,0.4);
  z-index: 100;
  transition: border-color 0.2s, color 0.2s;

  &:hover {
    border-color: #737373;
    color: #0a0a0a;
  }
`

export default function InviteButton() {
  const [copied, setCopied] = useState(false)
  const loggedIn = useAppSelector((state) => state.user.loggedIn)
  const roomId = useAppSelector((state) => state.room.roomId)

  if (!loggedIn || !roomId) return null

  const handleCopy = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${roomId}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <Tooltip title="Copy invite link to this room" placement="top">
      <Btn onClick={handleCopy}>
        {copied ? <CheckIcon sx={{ fontSize: 16, color: '#2ecc71' }} /> : <LinkIcon sx={{ fontSize: 16 }} />}
        {copied ? 'Copied!' : 'Invite'}
      </Btn>
    </Tooltip>
  )
}
