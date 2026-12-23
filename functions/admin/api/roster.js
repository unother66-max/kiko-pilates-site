import { readRoster, publishRoster } from '../../../server/instructors/instructorRepository.js'
import { HttpError } from '../../../server/instructors/adminAuth.js'
import { json } from '../../../server/instructors/http.js'
import { MAX_REQUEST_BYTES } from '../../../src/admin/rosterValidation.js'

async function readBody(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json'))
    throw new HttpError(415, 'JSON 요청만 허용합니다.')
  const reader = request.body?.getReader()
  if (!reader) throw new HttpError(400, '게시할 정보가 없습니다.')
  const chunks = []
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > MAX_REQUEST_BYTES) {
      await reader.cancel()
      throw new HttpError(413, '한 번에 업로드하는 사진 용량이 너무 큽니다. 나누어 게시해주세요.')
    }
    chunks.push(value)
  }
  const buffer = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    buffer.set(chunk, offset)
    offset += chunk.byteLength
  }
  try {
    return JSON.parse(new TextDecoder().decode(buffer))
  } catch {
    throw new HttpError(400, '게시 정보의 형식이 올바르지 않습니다.')
  }
}

export async function onRequest({ request, env, data }) {
  if (!data.email) throw new HttpError(401, '운영자 로그인이 필요합니다.')
  if (request.method === 'GET') return json({ ...(await readRoster(env)), email: data.email })
  if (request.method === 'POST') {
    const body = await readBody(request)
    if (typeof body?.revision !== 'string' || !/^[a-f0-9]{40}$/.test(body.revision))
      throw new HttpError(400, '최신 목록을 다시 불러와주세요.')
    return json({ ...(await publishRoster(env, body.revision, body.roster)), email: data.email })
  }
  throw new HttpError(405, '지원하지 않는 요청입니다.')
}
