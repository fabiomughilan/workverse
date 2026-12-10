import React from 'react'
import { Provider } from 'react-redux'
import { ThemeProvider } from '@mui/material/styles'

import './PhaserGame'
import muiTheme from './MuiTheme'
import App from './App'
import store from './stores'

function GameRoot() {
  return (
    <Provider store={store}>
      <ThemeProvider theme={muiTheme}>
        <App />
      </ThemeProvider>
    </Provider>
  )
}

export default GameRoot
