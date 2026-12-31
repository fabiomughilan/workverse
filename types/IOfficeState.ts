// Short text shown with a status. `until` is ms since epoch, or 0 for no end time.
export interface IStatusNote {
  text: string
  until: number
}

export interface IPlayer {
  userId?: string
  name: string
  x: number
  y: number
  anim: string
  readyToConnect: boolean
  videoConnected: boolean
  status: string
  statusNote?: IStatusNote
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

// The meeting in one meeting room, and what everyone in it has on.
export interface IMeeting {
  startedAt: number
  boardId: string
  members: Record<string, { mic: boolean; camera: boolean; screen: boolean; board: boolean }>
}

export interface IOfficeState {
  players: Record<string, IPlayer>
  computers: Record<string, IComputer>
  whiteboards: Record<string, IWhiteboard>
  chatMessages: IChatMessage[]
  // Who has which desk. A server from before desks could be claimed does not send it.
  desks?: Record<string, { userId: string; name: string }>
  // The meetings going on, by room, and the server's time. Older servers do not send them.
  meetings?: Record<string, IMeeting>
  now?: number
}
