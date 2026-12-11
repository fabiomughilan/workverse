// Map templates a team can choose when it is created. The ids must match
// MAP_TEMPLATES in client/src/maps/templates.ts. Teams created before templates
// existed have no mapId and use the default.

export const DEFAULT_MAP_ID = 'office'
export const MAP_IDS = ['office', 'open-floor']

export function isMapId(id: unknown): id is string {
  return typeof id === 'string' && MAP_IDS.indexOf(id) !== -1
}
