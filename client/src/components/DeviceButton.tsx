import React, { useState } from 'react'
import styled from 'styled-components'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import MicIcon from '@mui/icons-material/MicNone'
import MicOffIcon from '@mui/icons-material/MicOffOutlined'
import VideocamIcon from '@mui/icons-material/VideocamOutlined'
import VideocamOffIcon from '@mui/icons-material/VideocamOffOutlined'

import WebRTC from '../web/WebRTC'
import { MediaKind } from '../web/media'

const Pair = styled.div`
  display: flex;
  border-radius: 14px;
  background: #1a1a1a;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);

  button {
    display: grid;
    place-items: center;
    height: 44px;
    border: none;
    background: transparent;
    color: #fafafa;
    cursor: pointer;
  }

  button:first-child {
    width: 48px;
    border-radius: 14px 0 0 14px;
  }

  button:last-child {
    width: 32px;
    border-radius: 0 14px 14px 0;
    border-left: 1px solid rgba(255, 255, 255, 0.1);
  }

  button:hover {
    background: #2b2b2b;
  }

  button:focus-visible {
    outline: 2px solid #fafafa;
    outline-offset: 2px;
  }

  button:disabled {
    opacity: 0.5;
    cursor: progress;
  }

  .off {
    color: #f87171;
  }
`

const NAMES = {
  mic: { device: 'microphone', input: 'audioinput', On: MicIcon, Off: MicOffIcon },
  camera: { device: 'camera', input: 'videoinput', On: VideocamIcon, Off: VideocamOffIcon },
} as const

interface Props {
  kind: MediaKind
  on: boolean
  webRTC: WebRTC | undefined
  onError: (message: string | null) => void
}

// On/off button for the mic or camera, with a menu to choose which one to use.
export default function DeviceButton({ kind, on, webRTC, onError }: Props) {
  const [busy, setBusy] = useState(false)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const { device, input, On, Off } = NAMES[kind]

  const set = async (next: boolean, deviceId?: string) => {
    if (!webRTC) return
    setAnchor(null)
    setBusy(true)
    onError(await webRTC.setDevice(kind, next, deviceId))
    setBusy(false)
  }

  const openMenu = async (event: React.MouseEvent<HTMLElement>) => {
    const target = event.currentTarget
    const all = (await navigator.mediaDevices?.enumerateDevices()) ?? []
    // Browsers hide the names and ids until the site is allowed to use the device.
    setDevices(all.filter((d) => d.kind === input && d.label && d.deviceId))
    setAnchor(target)
  }

  const label = `Turn ${device} ${on ? 'off' : 'on'}`

  return (
    <Pair>
      <button type="button" className={on ? '' : 'off'} aria-label={label} title={label} disabled={busy} onClick={() => set(!on)}>
        {on ? <On /> : <Off />}
      </button>
      <button type="button" className="choose-device" aria-label={`Choose ${device}`} title={`Choose ${device}`} aria-haspopup="menu" disabled={busy} onClick={openMenu}>
        <ExpandLessIcon fontSize="small" />
      </button>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {devices.map((d) => (
          <MenuItem key={d.deviceId} selected={d.deviceId === webRTC?.deviceId(kind)} onClick={() => set(true, d.deviceId)} sx={{ fontSize: 14 }}>
            {d.label}
          </MenuItem>
        ))}
        {devices.length === 0 && (
          <MenuItem disabled sx={{ fontSize: 14 }}>
            Turn on your {device} to see your devices
          </MenuItem>
        )}
      </Menu>
    </Pair>
  )
}
