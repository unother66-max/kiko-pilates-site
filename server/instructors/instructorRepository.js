import { validateRoster, MAX_PHOTO_BYTES, PHOTO_FILE } from '../../src/admin/rosterValidation.js'
import { HttpError } from './adminAuth.js'

const rosterPath = 'src/data/instructorRoster.json'
const imageDirectory = 'public/images/instructors/'
const repo = 'unother66-max/kiko-pilates-site'
const apiRoot = `https://api.github.com/repos/${repo}`

function branchName(env) {
  if (!env.GITHUB_BRANCH || !/^[a-zA-Z0-9][a-zA-Z0-9/_-]*$/.test(env.GITHUB_BRANCH))
    throw new HttpError(503, '게시 대상 브랜치 설정이 필요합니다.')
  return env.GITHUB_BRANCH
}

async function github(env, path, options = {}) {
  if (!env.GITHUB_CONTENT_TOKEN) throw new HttpError(503, '게시 서버 설정이 필요합니다.')
  const response = await fetch(`${apiRoot}${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${env.GITHUB_CONTENT_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'KIKO-Instructor-Admin',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    redirect: 'error',
  })
  if (!response.ok) {
    if (options.conflict && [409, 422].includes(response.status))
      throw new HttpError(409, '다른 변경사항이 먼저 게시되었습니다. 최신 목록을 확인해주세요.')
    if (response.status === 404 && options.allowMissing) return null
    throw new HttpError(502, `저장소 요청에 실패했습니다. (${response.status})`)
  }
  return options.raw ? response : response.json()
}

function base64Bytes(value) {
  return Uint8Array.from(atob(value.replace(/\s/g, '')), (c) => c.charCodeAt(0))
}

async function currentHead(env) {
  const ref = await github(env, `/git/ref/heads/${encodeURIComponent(branchName(env))}`)
  return ref.object.sha
}

export async function readRoster(env) {
  const revision = await currentHead(env)
  const result = await github(env, `/contents/${rosterPath}?ref=${revision}`)
  if (result.encoding !== 'base64') throw new HttpError(502, '강사진 파일을 읽지 못했습니다.')
  const roster = validateRoster(JSON.parse(new TextDecoder().decode(base64Bytes(result.content))))
  return { revision, roster }
}

// Accept only an encoded, non-animated WebP with dimensions matching the upload.
function checkWebp(bytes, width, height) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const ascii = (start, length) => String.fromCharCode(...bytes.subarray(start, start + length))
  if (
    bytes.length < 30 ||
    ascii(0, 4) !== 'RIFF' ||
    ascii(8, 4) !== 'WEBP' ||
    view.getUint32(4, true) + 8 !== bytes.length
  )
    throw new Error('WebP 사진 형식이 올바르지 않습니다.')
  let size
  let imageCount = 0
  for (let offset = 12; offset + 8 <= bytes.length; ) {
    const type = ascii(offset, 4),
      length = view.getUint32(offset + 4, true),
      start = offset + 8
    if (start + length > bytes.length) throw new Error('사진 파일이 손상되었습니다.')
    if (type === 'ANIM' || type === 'ANMF') throw new Error('움직이는 이미지는 사용할 수 없습니다.')
    if (type === 'VP8L' && length >= 5 && bytes[start] === 0x2f) {
      const bits = view.getUint32(start + 1, true)
      size = [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
      imageCount++
    }
    if (type === 'VP8 ' && length >= 10 && ascii(start + 3, 3) === '\x9d\x01\x2a') {
      size = [view.getUint16(start + 6, true) & 0x3fff, view.getUint16(start + 8, true) & 0x3fff]
      imageCount++
    }
    if (type === 'VP8X' && (length !== 10 || bytes[start] & 2))
      throw new Error('움직이는 이미지는 사용할 수 없습니다.')
    offset = start + length + (length % 2)
  }
  if (imageCount !== 1 || !size || size[0] !== width || size[1] !== height)
    throw new Error('사진 해상도가 일치하지 않습니다.')
}

async function saveUpload(photo) {
  const { data, width, height } = photo.upload
  const base64 = data.slice('data:image/webp;base64,'.length)
  const bytes = base64Bytes(base64)
  if (bytes.length > MAX_PHOTO_BYTES) throw new Error('사진은 2MB 이하여야 합니다.')
  checkWebp(bytes, width, height)
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return { photo: { file: `${hash}.webp`, width, height }, base64 }
}

export async function publishRoster(env, revision, input) {
  let roster
  try {
    roster = validateRoster(input)
  } catch (error) {
    throw new HttpError(400, error.message)
  }
  const current = await readRoster(env)
  if (revision !== current.revision)
    throw new HttpError(409, '최신 목록이 변경되었습니다. 새로 불러온 뒤 수정해주세요.')
  const knownPhotos = new Map(
    current.roster.filter((t) => t.photo.file).map((t) => [t.photo.file, t.photo]),
  )
  const uploads = new Map()
  const profiles = []
  for (const profile of roster) {
    if (profile.photo.upload) {
      try {
        const upload = await saveUpload(profile.photo)
        uploads.set(upload.photo.file, upload.base64)
        profiles.push({ ...profile, photo: upload.photo })
      } catch (error) {
        throw new HttpError(400, error.message)
      }
    } else {
      if (profile.photo.file) {
        const currentPhoto = knownPhotos.get(profile.photo.file)
        if (
          !currentPhoto ||
          currentPhoto.width !== profile.photo.width ||
          currentPhoto.height !== profile.photo.height
        )
          throw new HttpError(400, '현재 목록에 없는 사진입니다.')
      }
      profiles.push(profile)
    }
  }
  const content = `${JSON.stringify(profiles, null, 2)}\n`
  if (new TextEncoder().encode(content).length > 800_000)
    throw new HttpError(400, '강사진 목록의 텍스트 용량이 너무 큽니다. 일부 내용을 줄여주세요.')
  const parent = await github(env, `/git/commits/${revision}`)
  const changes = [{ path: rosterPath, mode: '100644', type: 'blob', content }]
  for (const [file, content] of uploads) {
    const blob = await github(env, '/git/blobs', {
      method: 'POST',
      body: { content, encoding: 'base64' },
    })
    changes.push({ path: `${imageDirectory}${file}`, mode: '100644', type: 'blob', sha: blob.sha })
  }
  const tree = await github(env, '/git/trees', {
    method: 'POST',
    body: { base_tree: parent.tree.sha, tree: changes },
  })
  if (tree.sha === parent.tree.sha)
    return { revision, roster: profiles, message: '변경사항이 없습니다.' }
  const commit = await github(env, '/git/commits', {
    method: 'POST',
    body: {
      message: 'Update instructor roster from KIKO admin',
      tree: tree.sha,
      parents: [revision],
    },
  })
  // Never overwrite a branch if another publish or developer commit raced ours.
  await github(env, `/git/refs/heads/${encodeURIComponent(branchName(env))}`, {
    method: 'PATCH',
    conflict: true,
    body: { sha: commit.sha, force: false },
  })
  return {
    revision: commit.sha,
    roster: profiles,
    message:
      '강사진 정보를 저장했습니다. Cloudflare 자동 배포가 완료되면 공개 페이지에 반영됩니다.',
  }
}

export async function readPhoto(env, file) {
  if (!file || !PHOTO_FILE.test(file)) throw new HttpError(404, '사진을 찾을 수 없습니다.')
  const { revision, roster } = await readRoster(env)
  if (!roster.some((t) => t.photo.file === file))
    throw new HttpError(404, '사진을 찾을 수 없습니다.')
  const commit = await github(env, `/git/commits/${revision}`)
  const response = await github(env, `/git/trees/${commit.tree.sha}?recursive=1`)
  const entry = response.tree.find(
    (item) => item.path === `${imageDirectory}${file}` && item.type === 'blob',
  )
  if (!entry) throw new HttpError(404, '사진을 찾을 수 없습니다.')
  const blob = await github(env, `/git/blobs/${entry.sha}`)
  return base64Bytes(blob.content)
}
