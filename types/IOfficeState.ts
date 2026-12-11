export interface IPlayer {
  userId?: string
  name: string
  x: number
  y: number
  anim: string
  readyToConnect: boolean
  videoConnected: boolean
  status: string
  jobTitle: string
}

export interface IComputer {
  connectedUser: string[]
}

export interface IWhiteboard {
  roomId: string
  connectedUser: string[]
}

export interface IChatMessage {
  author: string
  createdAt: number
  content: string
}

export interface IOfficeState {
  players: Record<string, IPlayer>
  computers: Record<string, IComputer>
  whiteboards: Record<string, IWhiteboard>
  chatMessages: IChatMessage[]
}
