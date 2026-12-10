import Peer, { MediaConnection } from 'peerjs'
import Network from '../services/Network'
import store from '../stores'
import { setVideoConnected } from '../stores/UserStore'

export default class WebRTC {
  private myPeer: Peer
  private peers = new Map<string, { call: MediaConnection; video: HTMLVideoElement }>()
  private onCalledPeers = new Map<string, { call: MediaConnection; video: HTMLVideoElement }>()
  private videoGrid = document.querySelector('.video-grid')
  private buttonGrid = document.querySelector('.button-grid')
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
      if (!this.onCalledPeers.has(call.peer)) {
        call.answer(this.myStream)
        const video = document.createElement('video')
        this.onCalledPeers.set(call.peer, { call, video })

        call.on('stream', (userVideoStream) => {
          this.addVideoStream(video, userVideoStream)
        })
      }
      // on close is triggered manually with deleteOnCalledVideoStream()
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

        call.on('stream', (userVideoStream) => {
          this.addVideoStream(video, userVideoStream)
        })

        // on close is triggered manually with deleteVideoStream()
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
      peer?.call.close()
      peer?.video.remove()
      this.peers.delete(sanitizedId)
    }
  }

  // method to remove video stream (when we are the guest of the call)
  deleteOnCalledVideoStream(userId: string) {
    const sanitizedId = this.replaceInvalidId(userId)
    if (this.onCalledPeers.has(sanitizedId)) {
      const onCalledPeer = this.onCalledPeers.get(sanitizedId)
      onCalledPeer?.call.close()
      onCalledPeer?.video.remove()
      this.onCalledPeers.delete(sanitizedId)
    }
  }

  private injectStyles() {
    if (document.getElementById('webrtc-styles')) return
    const style = document.createElement('style')
    style.id = 'webrtc-styles'
    style.textContent = `
      .button-grid {
        position: fixed !important;
        bottom: 16px !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        top: auto !important;
        display: flex;
        flex-direction: row;
        gap: 12px;
        z-index: 50;
      }
      .video-grid {
        position: fixed !important;
        top: 62px !important;
        right: 16px !important;
        display: flex;
        flex-direction: column;
        gap: 6px;
        z-index: 50;
      }
      .video-grid video {
        width: 128px;
        height: 96px;
        border-radius: 10px;
        object-fit: cover;
        border: 2px solid #2e3058;
        background: #0a0b14;
        display: block;
      }
      .webrtc-btn {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        border: none;
        background: #3c4043;
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 0.15s, transform 0.1s;
        box-shadow: 0 2px 10px rgba(0,0,0,0.5);
        outline: none;
      }
      .webrtc-btn .material-icons {
        font-size: 22px;
        line-height: 1;
        user-select: none;
      }
      .webrtc-btn:hover { background: #5f6368; transform: scale(1.08); }
      .webrtc-btn--off { background: #ea4335; }
      .webrtc-btn--off:hover { background: #d33426; }
    `
    document.head.appendChild(style)
  }

  // method to set up mute/unmute and video on/off buttons
  setUpButtons() {
    this.injectStyles()

    const audioButton = document.createElement('button')
    audioButton.className = 'webrtc-btn'
    audioButton.innerHTML = '<span class="material-icons">mic</span>'
    audioButton.title = 'Mute microphone'
    audioButton.addEventListener('click', () => {
      if (this.myStream) {
        const track = this.myStream.getAudioTracks()[0]
        if (track.enabled) {
          track.enabled = false
          audioButton.innerHTML = '<span class="material-icons">mic_off</span>'
          audioButton.title = 'Unmute microphone'
          audioButton.classList.add('webrtc-btn--off')
        } else {
          track.enabled = true
          audioButton.innerHTML = '<span class="material-icons">mic</span>'
          audioButton.title = 'Mute microphone'
          audioButton.classList.remove('webrtc-btn--off')
        }
      }
    })

    const videoButton = document.createElement('button')
    videoButton.className = 'webrtc-btn'
    videoButton.innerHTML = '<span class="material-icons">videocam</span>'
    videoButton.title = 'Turn off camera'
    videoButton.addEventListener('click', () => {
      if (this.myStream) {
        const track = this.myStream.getVideoTracks()[0]
        if (track.enabled) {
          track.enabled = false
          videoButton.innerHTML = '<span class="material-icons">videocam_off</span>'
          videoButton.title = 'Turn on camera'
          videoButton.classList.add('webrtc-btn--off')
        } else {
          track.enabled = true
          videoButton.innerHTML = '<span class="material-icons">videocam</span>'
          videoButton.title = 'Turn off camera'
          videoButton.classList.remove('webrtc-btn--off')
        }
      }
    })

    this.buttonGrid?.append(audioButton)
    this.buttonGrid?.append(videoButton)
  }
}
