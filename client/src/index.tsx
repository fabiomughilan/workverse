import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { ThemeProvider } from '@mui/material/styles'

import './index.scss'
import muiTheme from './MuiTheme'
import App from './App'
import Landing from './Landing'
import store from './stores'

const container = document.getElementById('root')
const root = createRoot(container!)

const showLanding =
  window.location.pathname === '/' && !new URLSearchParams(window.location.search).has('room') && !new URLSearchParams(window.location.search).has('meeting')

if (showLanding) {
  root.render(
    <React.StrictMode>
      <Landing />
    </React.StrictMode>
  )
} else {
  import('./PhaserGame').then(() => {
    root.render(
      <React.StrictMode>
        <Provider store={store}>
          <ThemeProvider theme={muiTheme}>
            <App />
          </ThemeProvider>
        </Provider>
      </React.StrictMode>
    )
  })
}
