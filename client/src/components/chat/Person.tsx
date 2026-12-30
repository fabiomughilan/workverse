import React from 'react'
import styled from 'styled-components'
import { Face } from '../../theme/workspace'
import { TeamPerson, statusOf } from '../../utils/teamPeople'

const Wrap = styled.span`
  position: relative;
  flex: none;
  display: block;

  i {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 13px;
    height: 13px;
    border: 2px solid var(--dot-edge, var(--c-surface));
    border-radius: 50%;
  }
`

// A face with a dot for people who are in the office. The status is also written out where it matters.
export default function Person({ name, person, size }: { name: string; person?: TeamPerson; size: number }) {
  const status = statusOf(person)
  return (
    <Wrap title={status?.label}>
      <Face name={name} photo={person?.photo} size={size} />
      {status && <i style={{ background: status.color }} />}
    </Wrap>
  )
}
