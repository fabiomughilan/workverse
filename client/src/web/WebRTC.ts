import Peer, { MediaConnection } from 'peerjs'
import Network from '../services/Network'
import store from '../stores'
import { setVideoConnected } from '../stores/UserStore'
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
  private buttonsReady = false
  // Users whose call we cut. The pair stays apart until they step out of talking range.
  private hungUp = new Set<string>()
  private cutButton?: HTMLButtonElement
  // Incoming calls waiting for Accept or Decline, keyed by peer id.
  private pendingCalls = new Map<string, MediaConnection>()
  private myVideo = document.createElement('video')
  private myStream?: MediaStream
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

  // check if permission has been granted before
  checkPreviousPermission() {
    const permissionName = 'microphone' as PermissionName
    navigator.permissions?.query({ name: permissionName }).then((result) => {
      if (result.state === 'granted') this.getUserMedia(false)
    })
  }

  getUserMedia(alertOnError = true) {
    // ask the browser to get user media
    navigator.mediaDevices
      ?.getUserMedia({
        video: true,
        audio: true,
      })
      .then((stream) => {
        this.myStream = stream
        this.addVideoStream(this.myVideo, this.myStream)
        this.setUpButtons()
        store.dispatch(setVideoConnected(true))
        this.network.videoConnected()
      })
      .catch((error) => {
        if (alertOnError) window.alert('No webcam or microphone found, or permission is blocked')
      })
  }

  // method to call a peer
  connectToNewUser(userId: string) {
    if (this.myStream) {
      const sanitizedId = this.replaceInvalidId(userId)
      if (!this.peers.has(sanitizedId)) {
        console.log('calling', sanitizedId)
        const call = this.myPeer.call(sanitizedId, this.myStream)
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
    }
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
    if (this.cutButton) this.cutButton.hidden = this.peers.size === 0 && this.onCalledPeers.size === 0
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
    call.answer(this.myStream)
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

  // Start a call with a nearby user now (the T key). Needs our webcam to be on.
  startCallWith(userId: string) {
    if (!this.myStream) return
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
        top: 16px;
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

  // Mic, camera and Cut call controls. Runs on every successful getUserMedia call, so it
  // creates the controls only once.
  setUpButtons() {
    if (this.buttonsReady) return
    this.buttonsReady = true
    this.injectStyles()

    const micButton = document.createElement('button')
    micButton.type = 'button'
    micButton.className = 'webrtc-btn'
    this.renderControl(micButton, ICONS.mic, 'Mute', false)
    micButton.addEventListener('click', () => {
      const track = this.myStream?.getAudioTracks()[0]
      if (!track) return
      track.enabled = !track.enabled
      this.renderControl(
        micButton,
        track.enabled ? ICONS.mic : ICONS.micOff,
        track.enabled ? 'Mute' : 'Unmute',
        !track.enabled
      )
    })

    const videoButton = document.createElement('button')
    videoButton.type = 'button'
    videoButton.className = 'webrtc-btn'
    this.renderControl(videoButton, ICONS.video, 'Stop video', false)
    videoButton.addEventListener('click', () => {
      const track = this.myStream?.getVideoTracks()[0]
      if (!track) return
      track.enabled = !track.enabled
      this.renderControl(
        videoButton,
        track.enabled ? ICONS.video : ICONS.videoOff,
        track.enabled ? 'Stop video' : 'Start video',
        !track.enabled
      )
    })

    const cutButton = document.createElement('button')
    cutButton.type = 'button'
    cutButton.className = 'webrtc-btn webrtc-btn--cut'
    this.renderControl(cutButton, ICONS.cut, 'Cut call', false)
    cutButton.addEventListener('click', () => this.hangUpAll())

    this.cutButton = cutButton
    this.syncCutButton()
    this.buttonGrid?.append(micButton, videoButton, cutButton)
  }
}
