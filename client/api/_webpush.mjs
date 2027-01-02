// Web Push: how a server reaches a browser that has no page open. The message is encrypted for that
// browser (RFC 8291), so the push service in between cannot read it, and signed by us (RFC 8292).
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto'

const CURVE = 'prime256v1'
const RECORD_SIZE = 4096
const SIGNED_FOR_S = 12 * 60 * 60
const TIMEOUT_MS = 4000

// The push services of Chrome and Edge, Firefox, Safari, and Edge on Windows. Nothing else is ever called.
const SERVICES = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/]

const bytes = (text) => Buffer.from(text, 'base64url')
const hkdf = (salt, secret, info, length) => Buffer.from(hkdfSync('sha256', secret, salt, info, length))

export function publicKeyOf(privateKey) {
  const keys = createECDH(CURVE)
  keys.setPrivateKey(bytes(privateKey))
  return keys.getPublicKey()
}

export function isPushService(endpoint) {
  try {
    const { protocol, hostname, port } = new URL(endpoint)
    return protocol === 'https:' && port === '' && SERVICES.some((s) => s.test(hostname))
  } catch {
    return false
  }
}

// `fixed` holds the values that are random each time, for checking against the example in the standard.
export function encrypt(text, device, fixed = {}) {
  const theirs = bytes(device.p256dh)
  const mine = createECDH(CURVE)
  if (fixed.privateKey) mine.setPrivateKey(bytes(fixed.privateKey))
  else mine.generateKeys()
  const salt = fixed.salt ? bytes(fixed.salt) : randomBytes(16)

  const info = Buffer.concat([Buffer.from('WebPush: info\0'), theirs, mine.getPublicKey()])
  const secret = hkdf(bytes(device.auth), mine.computeSecret(theirs), info, 32)
  const key = hkdf(salt, secret, 'Content-Encoding: aes128gcm\0', 16)
  const nonce = hkdf(salt, secret, 'Content-Encoding: nonce\0', 12)

  const cipher = createCipheriv('aes-128-gcm', key, nonce)
  // The 2 marks the end of the last record.
  const sealed = Buffer.concat([cipher.update(text), cipher.update(Buffer.from([2])), cipher.final(), cipher.getAuthTag()])
  const head = Buffer.alloc(5)
  head.writeUInt32BE(RECORD_SIZE, 0)
  head[4] = 65
  return Buffer.concat([salt, head, mine.getPublicKey(), sealed])
}

export function authorization(endpoint, site, privateKey, now = Date.now()) {
  const publicKey = publicKeyOf(privateKey)
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + SIGNED_FOR_S, sub: site }
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`
  const key = createPrivateKey({
    format: 'jwk',
    key: { kty: 'EC', crv: 'P-256', d: privateKey, x: publicKey.subarray(1, 33).toString('base64url'), y: publicKey.subarray(33).toString('base64url') },
  })
  const signature = sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')
  return `vapid t=${unsigned}.${signature}, k=${publicKey.toString('base64url')}`
}

// Resolves to 'sent', 'gone' when that browser gets no more alerts, or 'failed'.
export async function deliver(device, text, { ttl, site, privateKey }) {
  if (!isPushService(device.endpoint)) return 'gone'
  let body
  try {
    body = encrypt(text, device)
  } catch {
    // Its keys are not usable, so it can never get one.
    return 'gone'
  }
  try {
    const response = await fetch(device.endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: authorization(device.endpoint, site, privateKey),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(ttl),
        Urgency: 'high',
      },
      body,
    })
    if (response.ok) return 'sent'
    if (response.status === 404 || response.status === 410) return 'gone'
    console.error(`${new URL(device.endpoint).hostname} answered ${response.status}: ${(await response.text()).slice(0, 200)}`)
  } catch (error) {
    console.error(`${new URL(device.endpoint).hostname} could not be reached: ${error.message}`)
  }
  return 'failed'
}
