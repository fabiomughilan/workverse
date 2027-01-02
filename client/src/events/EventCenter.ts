import Phaser from 'phaser'

export const phaserEvents = new Phaser.Events.EventEmitter()

export enum Event {
  PLAYER_JOINED = 'player-joined',
  PLAYER_UPDATED = 'player-updated',
  PLAYER_LEFT = 'player-left',
  MY_PLAYER_READY = 'my-player-ready',
  MY_PLAYER_NAME_CHANGE = 'my-player-name-change',
  MY_PLAYER_TEXTURE_CHANGE = 'my-player-texture-change',
  MY_PLAYER_VIDEO_CONNECTED = 'my-player-video-connected',
  MY_PLAYER_STATUS_CHANGE = 'my-player-status-change',
  MY_PLAYER_JOB_TITLE_CHANGE = 'my-player-job-title-change',
  ITEM_USER_ADDED = 'item-user-added',
  ITEM_USER_REMOVED = 'item-user-removed',
  ITEM_USERS_CLEARED = 'item-users-cleared',
  UPDATE_DIALOG_BUBBLE = 'update-dialog-bubble',
  SHOW_PLAYER_CARD = 'show-player-card',
  HIDE_PLAYER_CARD = 'hide-player-card',
  PIN_PLAYER_CARD = 'pin-player-card',
  UNPIN_PLAYER_CARD = 'unpin-player-card',
  OPEN_PEOPLE_SEARCH = 'open-people-search',
  WAVE_RECEIVED = 'wave-received',
  INCOMING_CALL = 'incoming-call',
  INCOMING_CALL_ENDED = 'incoming-call-ended',
  OUTGOING_CALL = 'outgoing-call',
  OUTGOING_CALL_ENDED = 'outgoing-call-ended',
  // Someone picked up, or I did.
  CALL_CONNECTED = 'call-connected',
}
