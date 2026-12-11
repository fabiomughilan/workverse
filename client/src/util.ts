export function sanitizeId(id: string) {
  let sanitized = id

  if (sanitized.length > 9 && sanitized.endsWith('-ss')) {
    sanitized = sanitized.substring(0, sanitized.length - 3)
  }

  return sanitized.replace(/[^0-9a-z]/gi, 'G')
}

// Avatar tones from the QuiverAI neutral ramp. White initials stay above 4.5:1 on each.
const colorArr = [
  '#262626',
  '#404040',
  '#525252',
  '#6b6b6b',
]

// determine name color by first character charCode
export function getColorByString(string: string) {
  return colorArr[Math.floor(string.charCodeAt(0) % colorArr.length)]
}

export function getAvatarString(name: string) {
  const part = name.split(' ')
  return part.length < 2 ? part[0][0] : part[0][0] + part[1][0]
}
