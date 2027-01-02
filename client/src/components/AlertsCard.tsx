import { useState } from 'react'
import styled from 'styled-components'
import Button from '@mui/material/Button'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { useAppSelector } from '../hooks'
import { BellIcon } from '../icons'
import { Panel, PHONE, ws } from '../theme/workspace'

const NOT_NOW_KEY = 'workverse_alerts_not_now'

const Card = styled(Panel)`
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 20px;
  padding: 14px 16px 14px 20px;

  > svg {
    flex: none;
    font-size: 26px;
    color: ${ws.blue};
  }

  p {
    flex: 1;
    min-width: 0;
    margin: 0;
  }

  .actions {
    flex: none;
    display: flex;
    gap: 4px;
  }

  @media ${PHONE} {
    flex-wrap: wrap;
    gap: 8px 12px;
    margin-top: 14px;
    padding: 14px 14px 8px;

    p {
      flex-basis: calc(100% - 38px);
    }

    .actions {
      width: 100%;
      justify-content: flex-end;
    }
  }
`

// Offers alerts once on each device. After that they are in the team menu.
export default function AlertsCard() {
  const { state, changing } = useAppSelector((s) => s.alert)
  const [closed, setClosed] = useState(() => localStorage.getItem(NOT_NOW_KEY) !== null)
  if (closed || (state !== 'off' && state !== 'home-screen')) return null

  const close = () => {
    localStorage.setItem(NOT_NOW_KEY, '1')
    setClosed(true)
  }

  return (
    <Card as="section" aria-label="Alerts">
      <BellIcon weight="fill" />
      {state === 'off' ? (
        <>
          <p>Get calls and messages on this device, even when Workverse is closed.</p>
          <div className="actions">
            <Button onClick={close}>Not now</Button>
            <Button variant="contained" disabled={changing} onClick={() => (phaserGame.scene.keys.bootstrap as Bootstrap).network.alerts.turnOn()}>
              {changing ? 'Turning on…' : 'Turn on alerts'}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>To get calls and messages when Workverse is closed, add it to your Home Screen: tap Share, then Add to Home Screen. Open it from there and turn on alerts.</p>
          <div className="actions">
            <Button onClick={close}>Got it</Button>
          </div>
        </>
      )}
    </Card>
  )
}
