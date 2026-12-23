import { HttpError } from './adminAuth.js'

export const protectedHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...protectedHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export function failure(error) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status)
  console.error('Instructor admin request failed:', error.name)
  return json({ error: '관리자 요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.' }, 500)
}
