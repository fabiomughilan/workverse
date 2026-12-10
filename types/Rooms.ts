export enum RoomType {
  LOBBY = 'lobby',
  PUBLIC = 'Workverse',
  CUSTOM = 'custom',
}

export interface IRoomData {
  name: string
  description: string
  password: string | null
  autoDispose: boolean
}

/** Replaces colyseus.js RoomAvailable — shape the UI expects */
export interface RoomAvailable {
  roomId: string
  clients: number
  maxClients: number
  metadata: {
    name: string
    description: string
    hasPassword: boolean
  }
  name?: string
}
