import Peer from 'peerjs'
import store from '../stores'
import { setMyStream, addVideoStream, removeVideoStream } from '../stores/ComputerStore'
import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'

const MAX_CALL_RETRIES = 10
const CALL_RETRY_DELAY_MS = 1000

export default class ShareScreenManager {
  private myPeer: Peer
  myStream?: MediaStream
  // Players we share with, and how many times a call to each has been retried.
  private callTargets = new Map<string, string>()
  private callAttempts = new Map<string, number>()

  constructor(private userId: string) {
    const sanatizedId = this.makeId(userId)
    this.myPeer = new Peer(sanatizedId)
    this.myPeer.on('error', (err) => {
      console.log('ShareScreenWebRTC err.type', err.type)
      console.error('ShareScreenWebRTC', err)
      // A call fails when the player's share connection is not registered yet. Retry it.
      const match = /Could not connect to peer (\S+)/.exec(err.message ?? '')
      if (err.type === 'peer-unavailable' && match) this.retryCall(match[1])
    })

    this.myPeer.on('call', (call) => {
      call.answer()

      call.on('stream', (userVideoStream) => {
        store.dispatch(addVideoStream({ id: call.peer, call, stream: userVideoStream }))
      })
      // we handled on close on our own
    })
  }

  onOpen() {
    if (this.myPeer.disconnected) {
      this.myPeer.reconnect()
    }
  }

  onClose() {
    this.stopScreenShare(false)
    this.myPeer.disconnect()
  }

  // PeerJS throws invalid_id error if it contains some characters such as that colyseus generates.
  // https://peerjs.com/docs.html#peer-id
  // Also for screen sharing ID add a `-ss` at the end.
  private makeId(id: string) {
    return `${id.replace(/[^0-9a-z]/gi, 'G')}-ss`
  }

  startScreenShare() {
    // @ts-ignore
    navigator.mediaDevices
      ?.getDisplayMedia({
        video: true,
        audio: true,
      })
      .then((stream) => {
        // Detect when user clicks "Stop sharing" outside of our UI.
        // https://stackoverflow.com/a/25179198
        const track = stream.getVideoTracks()[0]
        if (track) {
          track.onended = () => {
            this.stopScreenShare()
          }
        }

        this.myStream = stream
        store.dispatch(setMyStream(stream))

        // Call all existing users.
        const game = phaserGame.scene.keys.game as Game
        const computerItem = game.computerMap.get(store.getState().computer.computerId!)
        if (computerItem) {
          for (const userId of computerItem.currentUsers) {
            this.onUserJoined(userId)
          }
        }
      })
  }

  // TODO(daxchen): Fix this trash hack, if we call store.dispatch here when calling
  // from onClose, it causes redux reducer cycle, this may be fixable by using thunk
  // or something.
  stopScreenShare(shouldDispatch = true) {
    this.myStream?.getTracks().forEach((track) => track.stop())
    this.myStream = undefined
    if (shouldDispatch) {
      store.dispatch(setMyStream(null))
      // Manually let all other existing users know screen sharing is stopped
      const game = phaserGame.scene.keys.game as Game
      game.network.onStopScreenShare(store.getState().computer.computerId!)
    }
  }

  onUserJoined(userId: string) {
    if (userId === this.userId) return

    const sanatizedId = this.makeId(userId)
    this.callTargets.set(sanatizedId, userId)
    this.callAttempts.delete(sanatizedId)
    this.placeCall(sanatizedId)
  }

  private placeCall(sanatizedId: string) {
    if (!this.myStream) return
    this.myPeer.call(sanatizedId, this.myStream)
  }

  private retryCall(sanatizedId: string) {
    const userId = this.callTargets.get(sanatizedId)
    if (!userId) return
    const attempts = this.callAttempts.get(sanatizedId) ?? 0
    if (attempts >= MAX_CALL_RETRIES) {
      this.callTargets.delete(sanatizedId)
      this.callAttempts.delete(sanatizedId)
      return
    }
    this.callAttempts.set(sanatizedId, attempts + 1)
    setTimeout(() => {
      if (this.callTargets.has(sanatizedId)) this.placeCall(sanatizedId)
    }, CALL_RETRY_DELAY_MS)
  }

  onUserLeft(userId: string) {
    if (userId === this.userId) return

    const sanatizedId = this.makeId(userId)
    this.callTargets.delete(sanatizedId)
    this.callAttempts.delete(sanatizedId)
    store.dispatch(removeVideoStream(sanatizedId))
  }
}
