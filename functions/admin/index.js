import { HttpError } from '../../server/instructors/adminAuth.js'

export function onRequest({ request, env }) {
  if (!['GET', 'HEAD'].includes(request.method))
    throw new HttpError(405, '지원하지 않는 요청입니다.')
  return env.ASSETS.fetch(new Request(new URL('/admin/', request.url), { method: request.method }))
}
