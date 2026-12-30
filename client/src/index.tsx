import React from 'react'
import { createRoot } from 'react-dom/client'

import './index.scss'

const root = createRoot(document.getElementById('root')!)

const showLanding =
  window.location.pathname === '/' && !new URLSearchParams(window.location.search).has('room') && !new URLSearchParams(window.location.search).has('meeting')

if (showLanding) {
  document.body.classList.add('landing')
  import('./Landing').then(({ default: Landing }) => {
    root.render(
      <React.StrictMode>
        <Landing />
      </React.StrictMode>
    )
  })
} else {
  import('./GameRoot').then(({ default: GameRoot }) => {
    root.render(
      <React.StrictMode>
        <GameRoot />
      </React.StrictMode>
    )
  })
}
