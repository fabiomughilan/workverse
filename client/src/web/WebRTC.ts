import Peer, { MediaConnection } from 'peerjs'
import Network from '../services/Network'
import store from '../stores'
import { setMicOn, setCameraOn, setInCall } from '../stores/UserStore'
import { deviceError, silentAudioTrack, cameraOffTrack, MediaKind } from './media'
import { Event, phaserEvents } from '../events/EventCenter'

// How long we ring someone before we stop.
const OUTGOING_CALL_TIMEOUT_MS = 30000

export default class WebRTC {
  private myPeer: Peer
  private peers = new Map<string, { call: MediaConnection; video: HTMLVideoElement }>()
  private onCalledPeers = new Map<string, { call: MediaConnection; video: HTMLVideoElement }>()
  private videoGrid = document.querySelector('.video-grid')

  // Users whose call we cut. The pair stays apart until they step out of talking range.
  private hungUp = new Set<string>()
  // Incoming calls waiting for Accept or Decline, keyed by peer id.
  private pendingCalls = new Map<string, MediaConnection>()
  private myVideo = document.createElement('video')
  // Always holds one audio and one video track, so a call made with the camera or mic off can still
  // get them later. While a device is off or was never turned on, a stand-in track takes its place.
  private readonly myStream = new MediaStream()
  // Real device tracks that are in use now.
  private devices: Partial<Record<MediaKind, MediaStreamTrack>> = {}
  // Devices the browser is opening now, so a second click does not open them twice.
  private opening = new Set<MediaKind>()
  private announced = false
  private network: Network

  constructor(userId: string, network: Network) {
    const sanitizedId = this.replaceInvalidId(userId)
    this.myPeer = new Peer(sanitizedId)
    this.network = network
    console.log('userId:', userId)
    console.log('sanitizedId:', sanitizedId)
    this.myPeer.on('error', (err) => {
      console.log(err.type)
      console.error(err)
    })

    // mute your own video stream (you don't want to hear yourself)
    this.myVideo.muted = true

    this.injectStyles()

    // config peerJS
    this.initialize()
  }

  // PeerJS throws invalid_id error if it contains some characters such as that colyseus generates.
  // https://peerjs.com/docs.html#peer-id
  private replaceInvalidId(userId: string) {
    return userId.replace(/[^0-9a-z]/gi, 'G')
  }

  initialize() {
    this.myPeer.on('call', (call) => {
      if (this.isCalling(call.peer)) {
        this.answerCall(call)
        return
      }
      // Ring the player and wait for Accept or Decline.
      this.pendingCalls.set(call.peer, call)
      call.on('close', () => this.dropPendingCall(call.peer, call))
      phaserEvents.emit(Event.INCOMING_CALL, call.peer)
    })
  }

  // Your own picture and sound. The join screen shows it as a preview.
  get stream() {
    this.fillStream()
    return this.myStream
  }

  // Turns on the devices this site was already allowed to use.
  checkPreviousPermission() {
    const names: [MediaKind, string][] = [['mic', 'microphone'], ['camera', 'camera']]
    for (const [kind, name] of names) {
      navigator.permissions
        ?.query({ name: name as PermissionName })
        .then((result) => {
          if (result.state === 'granted') this.setDevice(kind, true)
        })
        .catch(() => {}) // Firefox cannot be asked about these
    }
  }

  // Turns the mic or camera on or off, or switches to another device. Resolves to a message for
  // the user when the device could not be opened.
  async setDevice(kind: MediaKind, on: boolean, deviceId?: string): Promise<string | null> {
    if (this.opening.has(kind)) return null
    const current = this.devices[kind]

    if (!on) {
      if (kind === 'mic') {
        // Kept open, so unmuting is instant.
        if (current) current.enabled = false
      } else {
        // Closed for real, so the camera light goes off.
        delete this.devices.camera
        this.useTrack(cameraOffTrack())
      }
      this.deviceChanged(kind, false)
      return null
    }

    if (current && !deviceId) {
      current.enabled = true
      this.deviceChanged(kind, true)
      return null
    }

    this.opening.add(kind)
    try {
      const wanted = deviceId ? { deviceId: { exact: deviceId } } : true
      const opened = await navigator.mediaDevices.getUserMedia(kind === 'mic' ? { audio: wanted } : { video: wanted })
      const track = opened.getTracks()[0]
      this.devices[kind] = track
      // Unplugged, or permission taken away.
      track.addEventListener('ended', () => {
        if (this.devices[kind] !== track) return
        delete this.devices[kind]
        this.useTrack(kind === 'mic' ? silentAudioTrack() : cameraOffTrack())
        this.deviceChanged(kind, false)
      })
      this.useTrack(track)
      this.deviceChanged(kind, true)
      return null
    } catch (error) {
      return deviceError(kind, error)
    } finally {
      this.opening.delete(kind)
    }
  }

  // The id of the device in use, to mark it in the device menu.
  deviceId(kind: MediaKind) {
    return this.devices[kind]?.getSettings().deviceId
  }

  private fillStream() {
    if (this.myStream.getAudioTracks().length === 0) this.myStream.addTrack(silentAudioTrack())
    if (this.myStream.getVideoTracks().length === 0) this.myStream.addTrack(cameraOffTrack())
  }

  // Puts a track in our stream and in every call, in place of the one it had.
  private useTrack(track: MediaStreamTrack) {
    for (const old of this.myStream.getTracks()) {
      if (old.kind !== track.kind) continue
      this.myStream.removeTrack(old)
      old.stop()
    }
    this.myStream.addTrack(track)
    for (const { call } of [...this.peers.values(), ...this.onCalledPeers.values()]) {
      const sender = call.peerConnection?.getSenders().find((s) => s.track?.kind === track.kind)
      sender?.replaceTrack(track).catch((err) => console.error(err))
    }
  }

  private deviceChanged(kind: MediaKind, on: boolean) {
    store.dispatch(kind === 'mic' ? setMicOn(on) : setCameraOn(on))
    if (!on) return
    if (!this.myVideo.isConnected) this.addVideoStream(this.myVideo, this.stream)
    if (!this.announced) {
      this.announced = true
      this.network.videoConnected()
    }
  }

  // method to call a peer
  connectToNewUser(userId: string) {
    const sanitizedId = this.replaceInvalidId(userId)
    if (this.peers.has(sanitizedId)) return
    console.log('calling', sanitizedId)
    const call = this.myPeer.call(sanitizedId, this.stream)
    const video = document.createElement('video')
    this.peers.set(sanitizedId, { call, video })
    this.syncInCall()
    phaserEvents.emit(Event.OUTGOING_CALL, sanitizedId)

    let answered = false
    call.on('stream', (userVideoStream) => {
      answered = true
      phaserEvents.emit(Event.OUTGOING_CALL_ENDED, sanitizedId)
      this.addVideoStream(video, userVideoStream)
    })
    call.on('close', () => {
      phaserEvents.emit(Event.OUTGOING_CALL_ENDED, sanitizedId)
      this.onCallerClosed(sanitizedId, call)
    })
    // Stop ringing after a while if nobody answers.
    setTimeout(() => {
      if (!answered && this.peers.get(sanitizedId)?.call === call) this.hangUpFrom(sanitizedId)
    }, OUTGOING_CALL_TIMEOUT_MS)
  }

  // method to add new video stream to videoGrid div
  addVideoStream(video: HTMLVideoElement, stream: MediaStream) {
    video.srcObject = stream
    video.playsInline = true
    video.addEventListener('loadedmetadata', () => {
      video.play()
    })
    if (this.videoGrid) this.videoGrid.append(video)
  }

  // method to remove video stream (when we are the host of the call)
  deleteVideoStream(userId: string) {
    const sanitizedId = this.replaceInvalidId(userId)
    if (this.peers.has(sanitizedId)) {
      const peer = this.peers.get(sanitizedId)
      this.peers.delete(sanitizedId)
      this.syncInCall()
      // A call that was still ringing sends no close event.
      phaserEvents.emit(Event.OUTGOING_CALL_ENDED, sanitizedId)
      peer?.call.close()
      peer?.video.remove()
    }
  }

  // method to remove video stream (when we are the guest of the call)
  deleteOnCalledVideoStream(userId: string) {
    const sanitizedId = this.replaceInvalidId(userId)
    if (this.onCalledPeers.has(sanitizedId)) {
      const onCalledPeer = this.onCalledPeers.get(sanitizedId)
      this.onCalledPeers.delete(sanitizedId)
      this.syncInCall()
      onCalledPeer?.call.close()
      onCalledPeer?.video.remove()
    }
  }

  // Cut call only shows while there is a call.
  private syncInCall() {
    store.dispatch(setInCall(this.peers.size > 0 || this.onCalledPeers.size > 0))
  }

  // Accept an incoming call.
  acceptCall(peerId: string) {
    const call = this.pendingCalls.get(peerId)
    if (!call) return
    this.pendingCalls.delete(peerId)
    phaserEvents.emit(Event.INCOMING_CALL_ENDED, peerId)
    this.answerCall(call)
  }

  // Decline an incoming call. The caller's side ends too, and the pair stays apart until they step out of range.
  declineCall(peerId: string) {
    const call = this.pendingCalls.get(peerId)
    if (!call) return
    this.pendingCalls.delete(peerId)
    phaserEvents.emit(Event.INCOMING_CALL_ENDED, peerId)
    this.hungUp.add(peerId)
    call.close()
  }

  // The caller stopped ringing before we answered.
  private dropPendingCall(peerId: string, call: MediaConnection) {
    if (this.pendingCalls.get(peerId) !== call) return
    this.pendingCalls.delete(peerId)
    phaserEvents.emit(Event.INCOMING_CALL_ENDED, peerId)
  }

  private answerCall(call: MediaConnection) {
    call.answer(this.stream)
    const video = document.createElement('video')
    this.onCalledPeers.set(call.peer, { call, video })
    this.syncInCall()

    call.on('stream', (userVideoStream) => {
      this.addVideoStream(video, userVideoStream)
    })
    // on close is triggered manually with deleteOnCalledVideoStream()
  }

  // Our outgoing call ended on the other side (declined or cut), so we drop it too.
  private onCallerClosed(peerId: string, call: MediaConnection) {
    const entry = this.peers.get(peerId)
    if (!entry || entry.call !== call) return
    this.peers.delete(peerId)
    entry.video.remove()
    this.hungUp.add(peerId)
    this.syncInCall()
  }

  // Whether we have a live call with this user, in either direction.
  isCalling(userId: string) {
    const id = this.replaceInvalidId(userId)
    return this.peers.has(id) || this.onCalledPeers.has(id)
  }

  hasHungUp(userId: string) {
    return this.hungUp.has(this.replaceInvalidId(userId))
  }

  clearHungUp(userId: string) {
    this.hungUp.delete(this.replaceInvalidId(userId))
  }

  // Ends our calls with one user. If we had a call with them, the pair stays apart until they
  // step out of talking range, so they are not reconnected at once.
  hangUpFrom(userId: string) {
    if (this.isCalling(userId)) this.hungUp.add(this.replaceInvalidId(userId))
    this.deleteVideoStream(userId)
    this.deleteOnCalledVideoStream(userId)
  }

  // Cancel a call we are ringing someone with.
  cancelOutgoingCall(userId: string) {
    this.hangUpFrom(userId)
    phaserEvents.emit(Event.OUTGOING_CALL_ENDED, this.replaceInvalidId(userId))
  }

  // Start a call with a nearby user now (the T key). Works with the mic and camera off too.
  startCallWith(userId: string) {
    this.clearHungUp(userId)
    if (!this.isCalling(userId)) this.connectToNewUser(userId)
  }

  // Cut call: end every call we have and tell everyone else to end theirs with us.
  hangUpAll() {
    const ids = [...new Set([...this.peers.keys(), ...this.onCalledPeers.keys()])]
    if (ids.length === 0) return
    ids.forEach((id) => this.hangUpFrom(id))
    this.network.hangUpCall()
  }

  private injectStyles() {
    if (document.getElementById('webrtc-styles')) return
    const style = document.createElement('style')
    style.id = 'webrtc-styles'
    style.textContent = `
      /* Peer video tiles: top-right of the office pane. Hidden when the office is not on screen. */
      .video-grid {
        position: fixed !important;
        top: 60px; /* below the team chip */
        right: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        z-index: 50;
        pointer-events: none;
      }
      .video-grid video {
        width: 160px;
        height: 120px;
        border-radius: 12px;
        object-fit: cover;
        border: 1px solid #e5e5e5;
        background: #171717;
        display: block;
        pointer-events: auto;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      }
      body > .video-grid {
        display: none !important;
      }
      @media (max-width: 760px) {
        .video-grid video {
          width: 112px;
          height: 84px;
        }
      }
    `
    document.head.appendChild(style)
  }
}
