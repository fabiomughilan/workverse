import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export type TeamRole = 'owner' | 'admin' | 'member'

export interface TeamSummary {
  id: string
  name: string
  inviteCode: string
  createdBy: string
  createdAt: number
  mapId?: string
}

export interface MyTeam {
  team: TeamSummary
  role: TeamRole
}

export interface CurrentTeam {
  id: string
  name: string
  role: TeamRole
  mapId?: string
}

export type AuthStatus = 'unknown' | 'signedOut' | 'signedIn'

interface AccountState {
  authStatus: AuthStatus
  teams: MyTeam[]
  currentTeam: CurrentTeam | null
  // The connection dropped and is being made again.
  reconnecting: boolean
}

export const accountSlice = createSlice({
  name: 'account',
  initialState: {
    authStatus: 'unknown',
    teams: [],
    currentTeam: null,
    reconnecting: false,
  } as AccountState,
  reducers: {
    setAuthStatus: (state, action: PayloadAction<AuthStatus>) => {
      state.authStatus = action.payload
    },
    setReconnecting: (state, action: PayloadAction<boolean>) => {
      state.reconnecting = action.payload
    },
    setMyTeams: (state, action: PayloadAction<MyTeam[]>) => {
      state.teams = action.payload
    },
    setCurrentTeam: (state, action: PayloadAction<CurrentTeam | null>) => {
      state.currentTeam = action.payload
    },
    setCurrentTeamRole: (state, action: PayloadAction<TeamRole>) => {
      if (state.currentTeam) state.currentTeam.role = action.payload
    },
  },
})

export const { setAuthStatus, setReconnecting, setMyTeams, setCurrentTeam, setCurrentTeamRole } = accountSlice.actions

export default accountSlice.reducer
