import React from 'react'
import styled from 'styled-components'

import Adam from '../images/login/Adam_login.png'
import Ash from '../images/login/Ash_login.png'
import Lucy from '../images/login/Lucy_login.png'
import Nancy from '../images/login/Nancy_login.png'
import { quiver } from '../theme/quiver'

export const characters = [
  { key: 'adam', label: 'Adam', img: Adam },
  { key: 'ash', label: 'Ash', img: Ash },
  { key: 'lucy', label: 'Lucy', img: Lucy },
  { key: 'nancy', label: 'Nancy', img: Nancy },
]

const Characters = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;

  label {
    position: relative;
    margin: 0;
    padding: 10px 4px 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    border-radius: 12px;
    background: ${quiver.card};
    box-shadow: inset 0 0 0 1px ${quiver.border};
    color: ${quiver.mutedForeground};
    font-size: 13px;
    cursor: pointer;
  }

  label:hover {
    background: ${quiver.accent};
  }

  /* The radio covers the card, so arrow keys and screen readers work as usual. */
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  label:has(input:checked) {
    background: ${quiver.accent};
    box-shadow: inset 0 0 0 2px ${quiver.foreground};
    color: ${quiver.foreground};
  }

  label:has(input:focus-visible) {
    outline: 2px solid ${quiver.ring};
    outline-offset: 3px;
  }

  img {
    width: 48px;
    height: 72px;
    image-rendering: pixelated;
  }
`

interface Props {
  value: string
  onPick: (key: string) => void
}

export default function CharacterPicker({ value, onPick }: Props) {
  return (
    <Characters>
      {characters.map((c) => (
        <label key={c.key}>
          <input type="radio" name="character" value={c.key} checked={c.key === value} onChange={() => onPick(c.key)} />
          <img src={c.img} alt="" />
          {c.label}
        </label>
      ))}
    </Characters>
  )
}
