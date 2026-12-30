import Peer, { MediaConnection } from 'peerjs'
import Network from '../services/Network'
import store from '../stores'
import { setMicOn, setCameraOn } from '../stores/UserStore'
import { addToast } from '../stores/ToastStore'
import { deviceError, silentAudioTrack, cameraOffTrack, MediaKind } from './media'
import { Event, phaserEvents } from '../events/EventCenter'

// How long we ring someone before we stop.
const OUTGOING_CALL_TIMEOUT_MS = 30000

// Feather-style icons on a 24px grid, drawn with strokes so they follow the button colour.
const ICONS = {
  mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  micOff:
    '<line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>',
  videoOff:
    '<path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/>',
  cut: '<path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="1" y1="1" x2="23" y2="23"/>',
}


export default class WebRTC {
  private myPeer: Peer
  private peers = new Map<string, { call: MediaConnection; video: HTMLVideoElement }>()
  private onCalledPeers = new Map<string, { call: MediaConnection; video: HTMLVideoElement }>()
  private videoGrid = document.querySelector('.video-grid')
  private buttonGrid = document.querySelector('.button-grid')
  // Users whose call we cut. The pair stays apart until they step out of talking range.
  private hungUp = new Set<string>()
  private micButton = document.createElement('button')
  private cameraButton = document.createElement('button')
  private cutButton = document.createElement('button')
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

    this.setUpButtons()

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
    this.syncDeviceButtons()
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
    this.syncCutButton()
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
      this.syncCutButton()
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
      this.syncCutButton()
      onCalledPeer?.call.close()
      onCalledPeer?.video.remove()
    }
  }

  // Cut call only shows while at least one call is live.
  private syncCutButton() {
    this.cutButton.hidden = this.peers.size === 0 && this.onCalledPeers.size === 0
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
    this.syncCutButton()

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
    this.syncCutButton()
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
    // QuiverAI palette (DESIGN.md): white surfaces, hairline borders, ink text.
    // Muted and camera-off get a soft red tint; Cut call is the one solid red control.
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
      body > .video-grid,
      body > .button-grid {
        display: none !important;
      }
      /* Call controls: one floating bar at the bottom centre of the office pane. */
      .button-grid {
        position: fixed !important;
        bottom: 24px !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        top: auto !important;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 6px;
        padding: 6px;
        z-index: 50;
        pointer-events: none;
        background: #ffffff;
        border: 1px solid #e5e5e5;
        border-radius: 999px;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px -12px rgba(0, 0, 0, 0.12);
      }
      .button-grid:empty {
        display: none;
      }
      .webrtc-btn {
        pointer-events: auto;
        height: 40px;
        padding: 0 16px 0 12px;
        border: 1px solid transparent;
        border-radius: 999px;
        background: transparent;
        color: #262626;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font: inherit;
        font-size: 14px;
        font-weight: 500;
        white-space: nowrap;
        cursor: pointer;
        outline: none;
        transition: background 0.15s, color 0.15s, border-color 0.15s;
      }
      .webrtc-btn[hidden] {
        display: none;
      }
      .webrtc-btn:hover {
        background: #f2f4f7;
      }
      .webrtc-btn:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 2px;
      }
      .webrtc-btn svg {
        width: 18px;
        height: 18px;
        flex-shrink: 0;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .webrtc-btn--off {
        background: #fef3f2;
        border-color: #fecdca;
        color: #b42318;
      }
      .webrtc-btn--off:hover {
        background: #fee4e2;
      }
      .webrtc-btn--cut {
        margin-left: 4px;
        padding: 0 18px 0 14px;
        background: #d92d20;
        color: #ffffff;
      }
      .webrtc-btn--cut:hover {
        background: #b42318;
      }
      /* Too narrow to fit beside the row of round buttons, so it goes above them. */
      @media (max-width: 1280px) {
        .button-grid {
          bottom: 72px !important;
        }
      }
      /* Phones: icons only, and smaller tiles. */
      @media (max-width: 760px) {
        .video-grid video {
          width: 112px;
          height: 84px;
        }
        .webrtc-btn,
        .webrtc-btn--cut {
          width: 44px;
          height: 44px;
          padding: 0;
          justify-content: center;
        }
        .webrtc-btn span {
          display: none;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .webrtc-btn {
          transition: none;
        }
      }
    `
    document.head.appendChild(style)
  }

  private renderControl(button: HTMLButtonElement, icon: string, label: string, off: boolean) {
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${label}</span>`
    button.setAttribute('aria-label', label)
    button.title = label
    button.classList.toggle('webrtc-btn--off', off)
  }

  private syncDeviceButtons() {
    const { micOn, cameraOn } = store.getState().user
    this.renderControl(this.micButton, micOn ? ICONS.mic : ICONS.micOff, micOn ? 'Mute' : 'Unmute', !micOn)
    this.renderControl(
      this.cameraButton,
      cameraOn ? ICONS.video : ICONS.videoOff,
      cameraOn ? 'Stop video' : 'Start video',
      !cameraOn
    )
  }

  private async toggleDevice(kind: MediaKind) {
    const { micOn, cameraOn } = store.getState().user
    const error = await this.setDevice(kind, kind === 'mic' ? !micOn : !cameraOn)
    if (error) store.dispatch(addToast({ type: 'info', message: error }))
  }

  // Mic, camera and Cut call controls, shown in the office even when both devices are off.
  private setUpButtons() {
    this.injectStyles()
    for (const button of [this.micButton, this.cameraButton, this.cutButton]) {
      button.type = 'button'
      button.className = 'webrtc-btn'
    }
    this.cutButton.classList.add('webrtc-btn--cut')
    this.renderControl(this.cutButton, ICONS.cut, 'Cut call', false)
    this.syncDeviceButtons()
    this.syncCutButton()

    this.micButton.addEventListener('click', () => this.toggleDevice('mic'))
    this.cameraButton.addEventListener('click', () => this.toggleDevice('camera'))
    this.cutButton.addEventListener('click', () => this.hangUpAll())
    this.buttonGrid?.append(this.micButton, this.cameraButton, this.cutButton)
  }
}
