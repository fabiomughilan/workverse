import { IStatusNote } from '../../../types/IOfficeState'
import { PlayerStatus } from '../../../types/PlayerStatus'

export const STATUS_TEXT_MAX = 60
export const NO_NOTE: IStatusNote = { text: '', until: 0 }

// What a person picked for themselves. Meeting rooms and being idle change what others
// see for a while, and this comes back afterwards.
export interface ChosenStatus {
  status: PlayerStatus
  note: IStatusNote
}

export const DEFAULT_STATUS: ChosenStatus = { status: PlayerStatus.AVAILABLE, note: NO_NOTE }

export function shownStatus(chosen: ChosenStatus, inMeetingRoom: boolean, idle: boolean): ChosenStatus {
  if (chosen.status === PlayerStatus.DND) return chosen
  if (inMeetingRoom) return { status: PlayerStatus.IN_MEETING, note: NO_NOTE }
  // "Lunch until 1:30" is still useful while someone is away, so the note stays.
  if (idle) return { status: PlayerStatus.AWAY, note: chosen.note }
  return chosen
}

export function formatClock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

// "Lunch until 1:30 PM", or an empty string when there is no note or it has ended.
export function noteLabel(note: IStatusNote | undefined, now = Date.now()): string {
  if (!note?.text || (note.until && note.until <= now)) return ''
  return note.until ? `${note.text} until ${formatClock(note.until)}` : note.text
}

// The next time the clock reads `time` ("13:30"): today, or tomorrow if it has passed.
export function nextTimeAt(time: string, now = Date.now()): number {
  const [h, m] = time.split(':').map(Number)
  const at = new Date(now)
  at.setHours(h, m, 0, 0)
  if (at.getTime() <= now) at.setDate(at.getDate() + 1)
  return at.getTime()
}
