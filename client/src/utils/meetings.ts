export interface MeetingItem {
  id: string
  title: string
  description: string
  startsAt: number
  durationMin: number
  createdBy: string
  createdByName: string
  roomId: string | null
  cancelled: boolean
  createdAt: number
}

export function buildInviteUrl(meetingId: string) {
  return `${window.location.origin}${window.location.pathname}?meeting=${meetingId}`
}

function icsDate(ms: number) {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

// RFC 5545 text escaping for SUMMARY and DESCRIPTION values.
function icsText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

export function buildIcs(meeting: MeetingItem): string {
  const url = buildInviteUrl(meeting.id)
  const end = meeting.startsAt + meeting.durationMin * 60000
  const description = [meeting.description, `Join: ${url}`].filter(Boolean).join('\n')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Workverse//Meetings//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${meeting.id}@workverse`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(meeting.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(meeting.title)}`,
    `DESCRIPTION:${icsText(description)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.join('\r\n') + '\r\n'
}

export function downloadIcs(meeting: MeetingItem) {
  const blob = new Blob([buildIcs(meeting)], { type: 'text/calendar;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${meeting.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'meeting'}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(link.href)
}
