import Peer, { MediaConnection } from 'peerjs'
import Network from '../services/Network'
import store from '../stores'
import { setMicOn, setCameraOn, setInCall } from '../stores/UserStore'
import { setCallStream, setSharing } from '../stores/MeetingStore'
import { deviceError, silentAudioTrack, cameraOffTrack, MediaKind } from './media'
import { Event, phaserEvents } from '../events/EventCenter'

// How long we ring someone before we stop.
const OUTGOING_CALL_TIMEOUT_MS = 30000
// How often we look for people in our meeting we are not connected to, and how long a call to one may
// take before we try again.
const MEETING_CHECK_MS = 3000
const MEETING_CALL_TIMEOUT_MS = 12000
// How long to wait before going back to the call service after it dropped us.
const CALL_SERVICE_RETRY_MS = 4000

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
  // While sharing: the screen, sent in place of the camera, and whether to turn that on again after.
  private screen?: { track: MediaStreamTrack; cameraAfter: boolean }
  // The other people in the meeting I am in. Null when I am in none.
  private meeting: Set<string> | null = null
  private meetingTimer?: number
  // People I am ringing elsewhere. When they come in, their call needs no Accept.
  private expected = new Set<string>()
  private myPeerId: string
  private network: Network

  constructor(userId: string, network: Network) {
    const sanitizedId = this.replaceInvalidId(userId)
    this.myPeer = new Peer(sanitizedId)
    this.myPeerId = sanitizedId
    this.network = network
    console.log('userId:', userId)
    console.log('sanitizedId:', sanitizedId)
    this.myPeer.on('error', (err) => {
      console.log(err.type)
      console.error(err)
    })
    // It drops us when the phone sleeps or the network changes. Without it nobody can call us.
    this.myPeer.on('disconnected', () => {
      window.setTimeout(() => {
        if (this.myPeer.disconnected && !this.myPeer.destroyed) this.myPeer.reconnect()
      }, CALL_SERVICE_RETRY_MS)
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
      // People in the same meeting are connected without ringing.
      // So are people who come in because I rang them.
      if (this.isCalling(call.peer) || this.meeting?.has(call.peer) || (this.expected.has(call.peer) && !this.meeting)) {
        this.answerCall(call)
        return
      }
      // Ring the player and wait for Accept or Decline.
      this.pendingCalls.set(call.peer, call)
      call.on('close', () => this.dropPendingCall(call.peer, call))
      if (call.metadata?.meeting) {
        // They heard that we are both in the meeting before we did. Answered in setMeeting.
        return
      }
      if (this.meeting) this.declineCall(call.peer)
      else phaserEvents.emit(Event.INCOMING_CALL, call.peer)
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

  // Sends a screen in place of the camera. Resolves to a message for the user when that failed.
  async shareScreen(): Promise<string | null> {
    let track: MediaStreamTrack
    try {
      track = (await navigator.mediaDevices.getDisplayMedia({ video: true })).getVideoTracks()[0]
    } catch (error) {
      // They closed the browser's list of screens.
      if ((error as Error | undefined)?.name === 'NotAllowedError') return null
      return 'Your screen could not be shared. Try again.'
    }
    if (!this.meeting) {
      track.stop()
      return null
    }
    // Text stays readable.
    track.contentHint = 'detail'
    // Stopped with the browser's own button.
    track.addEventListener('ended', () => {
      if (this.screen?.track === track) this.stopScreen()
    })
    const cameraAfter = this.screen?.cameraAfter ?? !!this.devices.camera
    delete this.devices.camera
    this.screen = { track, cameraAfter }
    this.useTrack(track)
    store.dispatch(setSharing(true))
    this.deviceChanged('camera', false)
    return null
  }

  async stopScreen() {
    if (!this.screen) return
    const { cameraAfter } = this.screen
    this.useTrack(cameraOffTrack())
    this.network.shareMeetingState()
    if (cameraAfter) await this.setDevice('camera', true)
  }

  // Keeps us on a call with everyone in the meeting, and nobody else. Null when we left it.
  setMeeting(userIds: string[] | null) {
    const before = this.meeting
    this.meeting = userIds && new Set(userIds.map((id) => this.replaceInvalidId(id)))
    for (const id of before ?? []) {
      if (this.meeting?.has(id)) continue
      this.endCall(id)
      // Sitting next to each other should not connect them again at once.
      this.hungUp.add(id)
    }
    if (!this.meeting) {
      window.clearInterval(this.meetingTimer)
      this.meetingTimer = undefined
      return
    }
    for (const id of [...this.pendingCalls.keys()]) {
      if (this.meeting.has(id)) this.acceptCall(id)
      else this.declineCall(id)
    }
    this.connectMeeting()
    this.meetingTimer ??= window.setInterval(() => this.connectMeeting(), MEETING_CHECK_MS)
  }

  // Of every two people, the one with the lower id calls.
  private connectMeeting() {
    for (const id of this.meeting ?? []) if (this.myPeerId < id && !this.isCalling(id)) this.callFromMeeting(id)
  }

  private callFromMeeting(id: string) {
    const call = this.myPeer.call(id, this.stream, { metadata: { meeting: true } })
    // Not connected to the call service now. The next check tries again.
    if (!call) return
    this.keepCall(this.peers, call)
    window.setTimeout(() => {
      if (this.peers.get(id)?.call === call && !store.getState().meeting.streams[id]) this.endCall(id)
    }, MEETING_CALL_TIMEOUT_MS)
    call.on('close', () => {
      if (this.peers.get(id)?.call === call) this.endCall(id)
    })
  }

  // Remembers a call, and shows the other person once their picture and sound arrive.
  private keepCall(calls: Map<string, { call: MediaConnection; video: HTMLVideoElement }>, call: MediaConnection) {
    const video = document.createElement('video')
    // They called again because the first call did not get through.
    calls.get(call.peer)?.video.remove()
    calls.set(call.peer, { call, video })
    this.syncInCall()
    call.on('stream', (stream) => {
      if (calls.get(call.peer)?.call !== call) return
      // We called each other at the same moment. One of the two is enough to see and hear.
      const twin = (calls === this.peers ? this.onCalledPeers : this.peers).get(call.peer)
      if (twin) {
        twin.video.srcObject = null
        twin.video.remove()
      }
      this.addVideoStream(video, stream)
      store.dispatch(setCallStream({ id: call.peer, stream }))
      // Either of us may have been the one to call, as standing close together also starts one.
      if (this.expected.delete(call.peer)) this.network.calls.connected()
    })
  }

  // Goes back to the call service at once, as its connection may be dead without either side knowing.
  // Calls going on do not pass through it.
  reconnect() {
    if (this.myPeer.destroyed) return
    if (!this.myPeer.disconnected) this.myPeer.disconnect()
    this.myPeer.reconnect()
  }

  // The others dropped their side while we were away.
  dropCalls() {
    for (const id of new Set([...this.peers.keys(), ...this.onCalledPeers.keys()])) this.endCall(id)
  }

  private endCall(id: string) {
    this.deleteVideoStream(id)
    this.deleteOnCalledVideoStream(id)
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
    if (track.kind === 'video' && this.screen && track !== this.screen.track) {
      this.screen = undefined
      store.dispatch(setSharing(false))
    }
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
    this.network.shareMeetingState()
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
    if (this.peers.has(sanitizedId) || this.meeting) return
    console.log('calling', sanitizedId)
    const call = this.myPeer.call(sanitizedId, this.stream)
    // Not connected to the call service now.
    if (!call) return
    this.keepCall(this.peers, call)
    phaserEvents.emit(Event.OUTGOING_CALL, sanitizedId)

    let answered = false
    call.on('stream', () => {
      answered = true
      phaserEvents.emit(Event.OUTGOING_CALL_ENDED, sanitizedId)
    })
    call.on('close', () => {
      phaserEvents.emit(Event.OUTGOING_CALL_ENDED, sanitizedId)
      this.onCallerClosed(sanitizedId, call)
    })
    // Stop ringing after a while if nobody answers.
    setTimeout(() => {
      if (!answered && this.peers.get(sanitizedId)?.call === call) this.cancelOutgoingCall(sanitizedId)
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
    for (const id of Object.keys(store.getState().meeting.streams)) {
      if (!this.isCalling(id)) store.dispatch(setCallStream({ id, stream: null }))
    }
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

  // Accepts the call this person is making to me, if there is one.
  acceptFrom(userId: string): boolean {
    const id = this.replaceInvalidId(userId)
    if (!this.pendingCalls.has(id)) return false
    this.acceptCall(id)
    return true
  }

  expect(userId: string, on = true) {
    if (on) this.expected.add(this.replaceInvalidId(userId))
    else this.expected.delete(this.replaceInvalidId(userId))
  }

  // Decline an incoming call. The caller's side ends too, and the pair stays apart until they step out of range.
  declineCall(peerId: string) {
    const call = this.pendingCalls.get(peerId)
    if (!call) return
    this.pendingCalls.delete(peerId)
    phaserEvents.emit(Event.INCOMING_CALL_ENDED, peerId)
    this.hungUp.add(peerId)
    call.close()
    this.network.endCallWith(peerId)
  }

  // The caller cancelled or left while we were ringing.
  dropRinging(userId: string) {
    const id = this.replaceInvalidId(userId)
    const call = this.pendingCalls.get(id)
    if (!call) return
    this.dropPendingCall(id, call)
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
    if (!this.meeting) phaserEvents.emit(Event.CALL_CONNECTED, call.peer)
    this.keepCall(this.onCalledPeers, call)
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
    this.network.endCallWith(this.replaceInvalidId(userId))
  }

  // Start a call with a nearby user now (the T key). Works with the mic and camera off too.
  startCallWith(userId: string) {
    this.clearHungUp(userId)
    // They are calling me already.
    if (this.acceptFrom(userId)) return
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
