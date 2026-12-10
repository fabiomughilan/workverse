export enum PlayerStatus {
  AVAILABLE = 'available',
  BUSY = 'busy',
  IN_MEETING = 'inMeeting',
  AWAY = 'away',
  DND = 'dnd',
}

export const STATUS_CONFIG: Record<PlayerStatus, { label: string; color: string; phaserColor: number }> = {
  [PlayerStatus.AVAILABLE]: { label: 'Available', color: '#2ecc71', phaserColor: 0x2ecc71 },
  [PlayerStatus.BUSY]:      { label: 'Busy',      color: '#e74c3c', phaserColor: 0xe74c3c },
  [PlayerStatus.IN_MEETING]:{ label: 'In Meeting', color: '#f39c12', phaserColor: 0xf39c12 },
  [PlayerStatus.AWAY]:      { label: 'Away',       color: '#95a5a6', phaserColor: 0x95a5a6 },
  [PlayerStatus.DND]:       { label: 'Do Not Disturb', color: '#8e44ad', phaserColor: 0x8e44ad },
}
