import { useEffect, useSyncExternalStore } from 'react'
import { PlayerStatus } from '../../../types/PlayerStatus'
import type { IStatusNote } from '../../../types/IOfficeState'
import phaserGame from '../PhaserGame'
import Bootstrap from '../scenes/Bootstrap'
import { ws } from '../theme/workspace'
import { noteLabel } from './status'

// Everyone on the team, with a status for those who are in the office right now.
export interface TeamPerson {
  userId: string
  name: string
  photo?: string
  jobTitle?: string
  status?: string
  note?: IStatusNote
}

interface Snapshot {
  teamId: string
  people: TeamPerson[]
  // False while loading, and with a server that cannot say who is in the office.
  knowsOffice: boolean
}

export const OFFICE_STATUS: Record<string, { label: string; color: string }> = {
  [PlayerStatus.AVAILABLE]: { label: 'Available', color: ws.free },
  [PlayerStatus.BUSY]: { label: 'Busy', color: ws.busy },
  [PlayerStatus.IN_MEETING]: { label: 'In a meeting', color: ws.busy },
  [PlayerStatus.AWAY]: { label: 'Away', color: ws.away },
  [PlayerStatus.DND]: { label: 'Do not disturb', color: ws.busy },
}

export function statusOf(person: TeamPerson | undefined) {
  if (!person?.status) return null
  const status = OFFICE_STATUS[person.status] ?? OFFICE_STATUS[PlayerStatus.AVAILABLE]
  return { color: status.color, label: noteLabel(person.note) || status.label }
}

const EVERY = 15000
let snapshot: Snapshot = { teamId: '', people: [], knowsOffice: false }
let timer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

async function refresh(teamId: string) {
  if (!teamId || document.hidden) return
  const { network } = phaserGame.scene.keys.bootstrap as Bootstrap
  try {
    const [members, office] = await Promise.all([
      network.listTeamMembers(teamId),
      network.listOfficePeople(teamId).catch(() => null),
      network.refreshChannels(teamId),
    ])
    if (snapshot.teamId !== teamId) return
    const inside = new Map((office ?? []).map((p) => [p.userId, p]))
    snapshot = {
      teamId,
      knowsOffice: office !== null,
      people: members.map((m) => {
        const here = inside.get(m.userId)
        return { userId: m.userId, name: m.name, photo: m.photo, jobTitle: m.jobTitle, status: here?.status, note: here?.statusNote }
      }),
    }
    listeners.forEach((l) => l())
  } catch {
    // Keep what is there and ask again next time.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

// Shared by every chat screen, so the server is asked once however many are open.
export function useTeamPeople(teamId: string): Snapshot {
  const current = useSyncExternalStore(subscribe, () => snapshot)
  useEffect(() => {
    if (snapshot.teamId !== teamId) {
      snapshot = { teamId, people: [], knowsOffice: false }
      clearInterval(timer)
      timer = undefined
    }
    if (timer) return
    refresh(teamId)
    timer = setInterval(() => refresh(snapshot.teamId), EVERY)
  }, [teamId])
  return current
}
