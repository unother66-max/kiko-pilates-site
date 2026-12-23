import { readPhoto } from '../../../server/instructors/instructorRepository.js'
import { HttpError } from '../../../server/instructors/adminAuth.js'

export async function onRequest({ request, env, data }) {
  if (!data.email) throw new HttpError(401, '운영자 로그인이 필요합니다.')
  if (request.method !== 'GET') throw new HttpError(405, '지원하지 않는 요청입니다.')
  const bytes = await readPhoto(env, new URL(request.url).searchParams.get('file'))
  return new Response(bytes, { headers: { 'Content-Type': 'image/webp' } })
}
