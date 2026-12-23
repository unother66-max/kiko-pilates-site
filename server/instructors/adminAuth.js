export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function decodeBase64Url(value) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}
function decodeJson(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)))
}

export async function authenticate(request, env) {
  const issuer = env.ACCESS_TEAM_DOMAIN?.replace(/\/$/, '')
  const audience = env.ACCESS_AUD
  const allowedEmails = (env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  if (
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    !audience ||
    !allowedEmails.length
  ) {
    throw new HttpError(503, '관리자 인증 설정이 필요합니다.')
  }
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token || token.length > 16384) throw new HttpError(401, '운영자 로그인이 필요합니다.')
  try {
    const parts = token.split('.')
    if (parts.length !== 3) throw new Error('token format')
    const header = decodeJson(parts[0]),
      payload = decodeJson(parts[1])
    const now = Math.floor(Date.now() / 1000)
    if (
      header.alg !== 'RS256' ||
      typeof header.kid !== 'string' ||
      payload.iss !== issuer ||
      !Array.isArray(payload.aud) ||
      !payload.aud.includes(audience) ||
      !Number.isFinite(payload.exp) ||
      now >= payload.exp ||
      (payload.nbf !== undefined && (!Number.isFinite(payload.nbf) || now < payload.nbf)) ||
      typeof payload.email !== 'string'
    )
      throw new Error('token claims')
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { redirect: 'error' })
    if (!response.ok) throw new Error('certificate request')
    const { keys } = await response.json()
    const jwk = keys.find((key) => key.kid === header.kid && key.kty === 'RSA')
    if (!jwk) throw new Error('unknown signature key')
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    )
    if (!valid) throw new Error('invalid signature')
    const email = payload.email.toLowerCase()
    if (!allowedEmails.includes(email)) throw new Error('email not allowed')
    return email
  } catch {
    throw new HttpError(403, '운영자 로그인 또는 접근 권한을 확인해주세요.')
  }
}
