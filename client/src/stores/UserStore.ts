import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { sanitizeId } from '../util'
import { BackgroundMode } from '../../../types/BackgroundMode'
import { PlayerStatus } from '../../../types/PlayerStatus'
import { IStatusNote } from '../../../types/IOfficeState'
import { NO_NOTE } from '../utils/status'
import { savedZoom } from '../utils/zoom'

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
    micOn: false,
    cameraOn: false,
    // True while at least one call is ringing out or live.
    inCall: false,
    loggedIn: false,
    playerNameMap: new Map<string, string>(),
    showJoystick: window.innerWidth < 650,
    myStatus: PlayerStatus.AVAILABLE,
    myStatusNote: NO_NOTE as IStatusNote,
    myJobTitle: '',
    savedProfile: null as SavedProfile | null,
    // The character I am in the office.
    myCharacter: '',
    officeZoom: savedZoom(),
    currentZone: null as { id: string; label: string } | null,
    playerStatusMap: {} as Record<string, string>,
    playerStatusNoteMap: {} as Record<string, IStatusNote>,
    playerJobTitleMap: {} as Record<string, string>,
    playerUserIdMap: {} as Record<string, string>,
    // Session id of the person close enough to talk to, or null.
    nearbyPlayerId: null as string | null,
    // Session id of the person my avatar is walking to, or null.
    walkingToId: null as string | null,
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
    setMicOn: (state, action: PayloadAction<boolean>) => {
      state.micOn = action.payload
    },
    setCameraOn: (state, action: PayloadAction<boolean>) => {
      state.cameraOn = action.payload
    },
    setInCall: (state, action: PayloadAction<boolean>) => {
      state.inCall = action.payload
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
    setMyStatus: (state, action: PayloadAction<{ status: PlayerStatus; note: IStatusNote }>) => {
      state.myStatus = action.payload.status
      state.myStatusNote = action.payload.note
    },
    setMyJobTitle: (state, action: PayloadAction<string>) => {
      state.myJobTitle = action.payload
    },
    setSavedProfile: (state, action: PayloadAction<SavedProfile | null>) => {
      state.savedProfile = action.payload
    },
    setMyCharacter: (state, action: PayloadAction<string>) => {
      state.myCharacter = action.payload
    },
    setOfficeZoom: (state, action: PayloadAction<number>) => {
      state.officeZoom = action.payload
    },
    setCurrentZone: (state, action: PayloadAction<{ id: string; label: string } | null>) => {
      state.currentZone = action.payload
    },
    setPlayerStatus: (state, action: PayloadAction<{ id: string; status: string }>) => {
      state.playerStatusMap[action.payload.id] = action.payload.status
    },
    setPlayerStatusNote: (state, action: PayloadAction<{ id: string; note: IStatusNote }>) => {
      state.playerStatusNoteMap[action.payload.id] = action.payload.note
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
    setWalkingToId: (state, action: PayloadAction<string | null>) => {
      state.walkingToId = action.payload
    },
    removePlayerData: (state, action: PayloadAction<string>) => {
      delete state.playerStatusMap[action.payload]
      delete state.playerStatusNoteMap[action.payload]
      delete state.playerJobTitleMap[action.payload]
      delete state.playerUserIdMap[action.payload]
    },
  },
})

export const {
  toggleBackgroundMode,
  setSessionId,
  setMicOn,
  setCameraOn,
  setInCall,
  setLoggedIn,
  setPlayerNameMap,
  removePlayerNameMap,
  setShowJoystick,
  setMyStatus,
  setMyJobTitle,
  setSavedProfile,
  setMyCharacter,
  setOfficeZoom,
  setCurrentZone,
  setPlayerStatus,
  setPlayerStatusNote,
  setPlayerJobTitle,
  setPlayerUserId,
  removePlayerData,
  setNearbyPlayerId,
  setWalkingToId,
} = userSlice.actions

export default userSlice.reducer
