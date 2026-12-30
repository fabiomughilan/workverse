import React from 'react'
import styled from 'styled-components'

import { STATUS_CONFIG } from '../../../types/PlayerStatus'
import { getColorByString } from '../util'
import { Person } from '../utils/people'
import { noteLabel } from '../utils/status'

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
`

const Avatar = styled.div<{ $color: string }>`
  position: relative;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: ${(p) => p.$color};
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
`

const Dot = styled.span<{ $color: string }>`
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 11px;
  height: 11px;
  border: 2px solid #141414;
  border-radius: 50%;
  background: ${(p) => p.$color};
`

const Lines = styled.div`
  min-width: 0;
  flex: 1;
  font-size: 12px;
  color: #a3a3a3;

  > div {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: 14px;
    font-weight: 600;
    color: #fafafa;
  }
`

// Who someone is and how they are doing: "Busy · Focusing until 3:00 PM".
export default function PersonSummary({ person, place }: { person: Person; place?: string }) {
  const cfg = STATUS_CONFIG[person.status]
  const status = [cfg.label, noteLabel(person.note)].filter(Boolean).join(' · ')
  const details = [person.jobTitle, place].filter(Boolean).join(' · ')

  return (
    <Row>
      <Avatar $color={getColorByString(person.name)} aria-hidden>
        {person.name.slice(0, 2).toUpperCase()}
        <Dot $color={cfg.color} />
      </Avatar>
      <Lines>
        <div className="name">{person.name}</div>
        <div>{status}</div>
        {details && <div>{details}</div>}
      </Lines>
    </Row>
  )
}
