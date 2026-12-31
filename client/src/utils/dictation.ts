import { useEffect, useRef, useState } from 'react'

// Speech typing is built into some browsers. TypeScript does not know it yet.
interface Recognition {
  lang: string
  continuous: boolean
  start(): void
  stop(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
const w = window as unknown as Record<string, (new () => Recognition) | undefined>
const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition

export const CAN_DICTATE = !!Speech

// Types what you say. `onWords` gets each finished phrase, `onError` a message for the user.
export function useDictation(onWords: (words: string) => void, onError: (message: string) => void) {
  const [listening, setListening] = useState(false)
  const running = useRef<Recognition | null>(null)
  const handlers = useRef({ onWords, onError })
  handlers.current = { onWords, onError }

  const stop = () => {
    const speech = running.current
    running.current = null
    speech?.stop()
    setListening(false)
  }
  useEffect(() => stop, [])

  const start = () => {
    if (!Speech) return
    const speech = new Speech()
    speech.lang = navigator.language
    speech.continuous = true
    speech.onresult = (e) => {
      // Stopped, or sent: words that arrive late are not wanted.
      if (running.current !== speech) return
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) handlers.current.onWords(e.results[i][0].transcript.trim())
      }
    }
    speech.onerror = ({ error }) => {
      if (error === 'no-speech' || error === 'aborted') return
      handlers.current.onError(
        error === 'not-allowed'
          ? 'Your browser is blocking the microphone. Allow it in the site settings, then try again.'
          : 'Speech typing is not working right now. Try again in a moment.'
      )
    }
    speech.onend = () => {
      if (running.current === speech) stop()
    }
    running.current = speech
    speech.start()
    setListening(true)
  }

  return { listening, start, stop }
}
