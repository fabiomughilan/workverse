import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { sanitizeId } from '../util'
import { BackgroundMode } from '../../../types/BackgroundMode'
import { PlayerStatus } from '../../../types/PlayerStatus'

import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'

// The workspace is always light. The clock no longer picks a dark backdrop.
export function getInitialBackgroundMode() {
  return BackgroundMode.DAY
}

export interface SavedProfile {
  name: string
  jobTitle: string
  avatarKey: string
}

export const userSlice = createSlice({
  name: 'user',
  initialState: {
    backgroundMode: getInitialBackgroundMode(),
    sessionId: '',
    videoConnected: false,
    loggedIn: false,
    playerNameMap: new Map<string, string>(),
    showJoystick: window.innerWidth < 650,
    myStatus: PlayerStatus.AVAILABLE,
    myJobTitle: '',
    savedProfile: null as SavedProfile | null,
    currentZone: null as { id: string; label: string } | null,
    playerStatusMap: {} as Record<string, string>,
    playerJobTitleMap: {} as Record<string, string>,
    playerUserIdMap: {} as Record<string, string>,
    // Session id of the person close enough to talk to, or null.
    nearbyPlayerId: null as string | null,
  },
  reducers: {
    toggleBackgroundMode: (state) => {
      const newMode =
        state.backgroundMode === BackgroundMode.DAY ? BackgroundMode.NIGHT : BackgroundMode.DAY
      state.backgroundMode = newMode
      const bootstrap = phaserGame.scene.keys.bootstrap as Bootstrap
      bootstrap.changeBackgroundMode(newMode)
    },
    setSessionId: (state, action: PayloadAction<string>) => {
      state.sessionId = action.payload
    },
    setVideoConnected: (state, action: PayloadAction<boolean>) => {
      state.videoConnected = action.payload
    },
    setLoggedIn: (state, action: PayloadAction<boolean>) => {
      state.loggedIn = action.payload
    },
    setPlayerNameMap: (state, action: PayloadAction<{ id: string; name: string }>) => {
      state.playerNameMap.set(sanitizeId(action.payload.id), action.payload.name)
    },
    removePlayerNameMap: (state, action: PayloadAction<string>) => {
      state.playerNameMap.delete(sanitizeId(action.payload))
    },
    setShowJoystick: (state, action: PayloadAction<boolean>) => {
      state.showJoystick = action.payload
    },
    setMyStatus: (state, action: PayloadAction<PlayerStatus>) => {
      state.myStatus = action.payload
    },
    setMyJobTitle: (state, action: PayloadAction<string>) => {
      state.myJobTitle = action.payload
    },
    setSavedProfile: (state, action: PayloadAction<SavedProfile | null>) => {
      state.savedProfile = action.payload
    },
    setCurrentZone: (state, action: PayloadAction<{ id: string; label: string } | null>) => {
      state.currentZone = action.payload
    },
    setPlayerStatus: (state, action: PayloadAction<{ id: string; status: string }>) => {
      state.playerStatusMap[action.payload.id] = action.payload.status
    },
    setPlayerJobTitle: (state, action: PayloadAction<{ id: string; jobTitle: string }>) => {
      state.playerJobTitleMap[action.payload.id] = action.payload.jobTitle
    },
    setPlayerUserId: (state, action: PayloadAction<{ id: string; userId: string }>) => {
      state.playerUserIdMap[action.payload.id] = action.payload.userId
    },
    setNearbyPlayerId: (state, action: PayloadAction<string | null>) => {
      state.nearbyPlayerId = action.payload
    },
    removePlayerData: (state, action: PayloadAction<string>) => {
      delete state.playerStatusMap[action.payload]
      delete state.playerJobTitleMap[action.payload]
      delete state.playerUserIdMap[action.payload]
    },
  },
})

export const {
  toggleBackgroundMode,
  setSessionId,
  setVideoConnected,
  setLoggedIn,
  setPlayerNameMap,
  removePlayerNameMap,
  setShowJoystick,
  setMyStatus,
  setMyJobTitle,
  setSavedProfile,
  setCurrentZone,
  setPlayerStatus,
  setPlayerJobTitle,
  setPlayerUserId,
  removePlayerData,
  setNearbyPlayerId,
} = userSlice.actions

export default userSlice.reducer
