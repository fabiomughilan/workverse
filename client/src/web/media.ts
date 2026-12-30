export type MediaKind = 'mic' | 'camera'

let audio: AudioContext | undefined

// Sound of nothing, sent while the mic was never turned on.
export function silentAudioTrack(): MediaStreamTrack {
  audio ??= new AudioContext()
  return audio.createMediaStreamDestination().stream.getAudioTracks()[0]
}

// The picture others see while our camera is off.
export function cameraOffTrack(): MediaStreamTrack {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 240
  const ctx = canvas.getContext('2d')!
  const draw = () => {
    ctx.fillStyle = '#262626'
    ctx.fillRect(0, 0, 320, 240)
    ctx.fillStyle = '#d4d4d4'
    ctx.font = '500 26px Inter, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Camera off', 160, 120)
  }
  draw()
  const track = canvas.captureStream(2).getVideoTracks()[0]
  // A picture that never changes sends no frames, and someone who joins later would see nothing.
  const timer = window.setInterval(() => {
    if (track.readyState === 'ended') window.clearInterval(timer)
    else draw()
  }, 1000)
  return track
}

export function deviceError(kind: MediaKind, error: unknown): string {
  const device = kind === 'mic' ? 'microphone' : 'camera'
  const name = (error as Error | undefined)?.name
  if (name === 'NotAllowedError') {
    return `Your browser is blocking the ${device}. Allow it in the site settings, then try again.`
  }
  if (name === 'NotReadableError') {
    return `Another app is using your ${device}. Close it there, then try again.`
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return `No ${device} found. Connect one, then try again.`
  }
  return `Your ${device} could not be turned on. Try again.`
}
