import { useEffect, useMemo } from 'react'
import { useAppSelector } from '../hooks'
import { IStatusNote } from '../../../types/IOfficeState'
import { PlayerStatus } from '../../../types/PlayerStatus'
import { sanitizeId } from '../util'
import phaserGame from '../PhaserGame'
import Game from '../scenes/Game'

export interface Person {
  // Match session id, the key the game and server use.
  id: string
  userId: string
  name: string
  status: PlayerStatus
  note?: IStatusNote
  jobTitle: string
}

// Everyone else in the office who has finished joining, by name. Names are stored under a
// sanitized id and everything else under the plain one, so look them up here only.
export function usePeople(): Person[] {
  const user = useAppSelector((s) => s.user)
  const { playerNameMap, playerUserIdMap, playerStatusMap, playerStatusNoteMap, playerJobTitleMap } = user
  return useMemo(
    () =>
      Object.entries(playerUserIdMap)
        .map(([id, userId]) => ({
          id,
          userId,
          name: playerNameMap.get(sanitizeId(id)) ?? '',
          status: (playerStatusMap[id] ?? PlayerStatus.AVAILABLE) as PlayerStatus,
          note: playerStatusNoteMap[id],
          jobTitle: playerJobTitleMap[id] ?? '',
        }))
        .filter((p) => p.name)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [playerNameMap, playerUserIdMap, playerStatusMap, playerStatusNoteMap, playerJobTitleMap]
  )
}

export function gameScene(): Game {
  return phaserGame.scene.keys.game as Game
}

// While a text box is open, typing must not move the avatar.
export function useGameKeysOff(off: boolean) {
  useEffect(() => {
    if (!off) return
    gameScene().disableKeys()
    return () => gameScene().enableKeys()
  }, [off])
}
