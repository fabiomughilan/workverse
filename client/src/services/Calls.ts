import store from '../stores'
import { Caller, callEnded, callStarted, setJoiningCall, setRinging, setRingingMe } from '../stores/CallStore'
import { addToast } from '../stores/ToastStore'
import { Event, phaserEvents } from '../events/EventCenter'
import { callerOf } from '../utils/caller'
import { alertsAreOn, clearAlert, notifyCall } from '../utils/notify'
import type Network from './Network'

// What the server tells an open app about calls (server/nakama/src/alerts.ts).
const RINGING = 101
const RING_OVER = 102
const RING_ANSWERED = 103

const RING_AGAIN_MS = 12000
const RING_FOR_MS = 60000
// After they accept: opening the app and joining takes a while on a phone.
const COMING_FOR_MS = 180000
// The caller rings again well before this.
const RINGING_ME_FOR_MS = 30000

const say = (message: string) => store.dispatch(addToast({ type: 'info', message }))

// Calls run between two people in the same office (web/WebRTC.ts). This gets someone there who is
// somewhere else: their phone and computer ring, and when they come in, the call starts by itself.
export default class Calls {
  private ringAgain?: ReturnType<typeof setInterval>
  private giveUp?: ReturnType<typeof setTimeout>
  private ringingMeEnds?: ReturnType<typeof setTimeout>

  constructor(private network: Network) {
    phaserEvents.on(Event.MY_PLAYER_READY, this.entered, this)
    phaserEvents.on(Event.INCOMING_CALL, (id: string) => {
      store.dispatch(callStarted({ list: 'incoming', id }))
      const caller = callerOf(id)
      if (caller && document.hidden) notifyCall(caller)
    })
    phaserEvents.on(Event.INCOMING_CALL_ENDED, (id: string) => {
      store.dispatch(callEnded({ list: 'incoming', id }))
      const caller = callerOf(id)
      if (caller) clearAlert(`call:${caller.userId}`)
    })
    phaserEvents.on(Event.OUTGOING_CALL, (id: string) => store.dispatch(callStarted({ list: 'outgoing', id })))
    phaserEvents.on(Event.OUTGOING_CALL_ENDED, (id: string) => store.dispatch(callEnded({ list: 'outgoing', id })))
  }

  // ─── Calling someone ──────────────────────────────────────────────────────

  call(person: Caller) {
    const { meeting, call, user } = store.getState()
    if (meeting.room || call.ringing || call.joining) return
    if (user.loggedIn && this.network.isHere(person.userId)) {
      this.network.webRTC?.startCallWith(person.userId)
      return
    }
    // Opens the office if I am not in it (components/RoomSelectionDialog.tsx).
    store.dispatch(setRinging({ userId: person.userId, name: person.name, stage: 'entering' }))
    if (user.loggedIn) this.ring()
  }

  private entered() {
    const { joining, ringing } = store.getState().call
    if (joining) {
      store.dispatch(setJoiningCall(null))
      this.network.webRTC?.startCallWith(joining.userId)
    } else if (ringing?.stage === 'entering') this.ring()
  }

  private async ring() {
    const person = store.getState().call.ringing!
    // They may have come in while I did.
    if (this.network.isHere(person.userId)) {
      store.dispatch(setRinging(null))
      this.network.webRTC?.startCallWith(person.userId)
      return
    }
    const still = () => {
      const now = store.getState().call.ringing
      return now?.userId === person.userId ? now : null
    }
    this.network.webRTC?.expect(person.userId)
    try {
      const { quiet, reached } = await this.network.ringPerson(person.userId)
      if (!still()) {
        // Cancelled in the meantime.
        this.network.stopRinging(person.userId, false)
        return
      }
      if (quiet || !reached) {
        this.stop()
        if (quiet) say(`${person.name} has Do Not Disturb on`)
        else {
          this.network.stopRinging(person.userId, false)
          say(`${person.name} can’t be reached. Their Workverse is closed and alerts are off. Send a message instead.`)
        }
        return
      }
    } catch (e) {
      console.warn('Could not ring', e)
      if (still()) {
        this.stop()
        say(`Could not call ${person.name}. Check your connection and try again.`)
      }
      return
    }
    // They can be faster than the server's answer to me.
    if (still()!.stage === 'coming') return
    store.dispatch(setRinging({ ...person, stage: 'ringing' }))
    this.ringAgain = setInterval(() => this.network.ringPerson(person.userId).catch(() => {}), RING_AGAIN_MS)
    this.giveUp = setTimeout(() => this.cancel(`${person.name} didn’t answer`), RING_FOR_MS)
  }

  private stop() {
    const { ringing } = store.getState().call
    clearInterval(this.ringAgain)
    clearTimeout(this.giveUp)
    if (ringing) this.network.webRTC?.expect(ringing.userId, false)
    store.dispatch(setRinging(null))
  }

  cancel(message?: string) {
    const { ringing } = store.getState().call
    if (!ringing) return
    this.stop()
    if (ringing.stage !== 'entering') this.network.stopRinging(ringing.userId, false)
    if (message) say(message)
  }

  // They came in, and we can hear each other.
  connected() {
    const { ringing } = store.getState().call
    if (!ringing) return
    this.stop()
    this.network.stopRinging(ringing.userId, true)
  }

  // The office did not open, so there is no call either.
  officeFailed() {
    this.cancel()
    store.dispatch(setJoiningCall(null))
  }

  // ─── Someone calls me ─────────────────────────────────────────────────────

  told(code: number | undefined, content: unknown) {
    const { from, name = 'Someone', accept } = (content ?? {}) as { from?: string; name?: string; accept?: boolean }
    if (!from) return
    const { ringing } = store.getState().call
    if (code === RINGING) this.ringMe({ userId: from, name })
    else if (code === RING_OVER) this.stopRingingMe(from)
    else if (code === RING_ANSWERED && ringing?.userId === from) {
      if (!accept) {
        this.stop()
        say(`${ringing.name} can’t talk right now`)
        return
      }
      clearInterval(this.ringAgain)
      clearTimeout(this.giveUp)
      store.dispatch(setRinging({ ...ringing, stage: 'coming' }))
      this.giveUp = setTimeout(() => this.cancel(`${ringing.name} didn’t make it in`), COMING_FOR_MS)
    }
  }

  private ringMe(caller: Caller) {
    const { call, meeting } = store.getState()
    // As with calls from people beside you.
    if (meeting.room) {
      this.network.answerRing(caller.userId, false).catch(() => {})
      return
    }
    if (call.joining?.userId === caller.userId) return
    if (!call.ringingMe && document.hidden && !alertsAreOn()) notifyCall(caller)
    store.dispatch(setRingingMe(caller))
    clearTimeout(this.ringingMeEnds)
    this.ringingMeEnds = setTimeout(() => this.stopRingingMe(caller.userId), RINGING_ME_FOR_MS)
  }

  private stopRingingMe(userId: string) {
    clearAlert(`call:${userId}`)
    if (store.getState().call.ringingMe?.userId !== userId) return
    clearTimeout(this.ringingMeEnds)
    store.dispatch(setRingingMe(null))
  }

  decline(userId: string) {
    this.stopRingingMe(userId)
    this.network.answerRing(userId, false).catch(() => {})
  }

  // From the prompt in the app, or from an alert that was tapped.
  async accept(userId: string) {
    this.stopRingingMe(userId)
    if (this.network.webRTC?.acceptFrom(userId)) return
    try {
      const answer = await this.network.answerRing(userId, true)
      if (!answer.roomId || !answer.teamId) {
        say('This call has ended')
        return
      }
      const { room, user, account } = store.getState()
      if (this.network.isIn(answer.roomId) && user.loggedIn) {
        this.network.webRTC?.startCallWith(userId)
        return
      }
      if (room.roomJoined && !this.network.isIn(answer.roomId)) {
        // One office at a time. A fresh start leaves this one.
        window.location.assign(`/play?team=${answer.teamId}&call=${userId}`)
        return
      }
      if (account.currentTeam?.id !== answer.teamId) await this.network.selectTeam(answer.teamId)
      store.dispatch(setJoiningCall({ userId, name: answer.name ?? 'Someone', roomId: answer.roomId }))
    } catch (e) {
      console.warn('Could not answer', e)
      say('Could not join the call. Check your connection and try again.')
    }
  }

  stopJoining() {
    store.dispatch(setJoiningCall(null))
  }
}
