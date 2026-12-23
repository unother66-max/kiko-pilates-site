export const MAX_PHOTO_BYTES = 2 * 1024 * 1024
export const MAX_REQUEST_BYTES = 20 * 1024 * 1024
export const ORIGINAL_IDS = new Set([
  'jang-jihee',
  'jin-suji',
  'mun-jeonghee',
  'won-yejin',
  'park-aram',
  'park-boram',
  'go-eunsae',
  'park-nahyun',
  'kim-rakyung',
])
export const PHOTO_FILE = /^[a-f0-9]{64}\.webp$/
const fields = ['PILATES', 'BALLET']

function requireText(value, label, max, optional = false) {
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.length > max) {
    throw new Error(`${label} 항목을 확인해주세요. (최대 ${max}자)`)
  }
  return value.trim()
}

function dimension(value) {
  if (!Number.isInteger(value) || value < 1 || value > 4096)
    throw new Error('사진 크기를 확인해주세요.')
  return value
}

export function validateRoster(roster) {
  if (!Array.isArray(roster) || roster.length > 50)
    throw new Error('강사진은 최대 50명까지 관리할 수 있습니다.')
  const ids = new Set()
  return roster.map((teacher, index) => {
    const label = `${index + 1}번 강사`
    if (!teacher || typeof teacher !== 'object')
      throw new Error(`${label} 정보가 올바르지 않습니다.`)
    const id = requireText(teacher.id, '강사 ID', 80)
    if (!/^[a-z0-9-]+$/.test(id) || ids.has(id))
      throw new Error('강사 ID가 중복되거나 올바르지 않습니다.')
    ids.add(id)
    if (!fields.includes(teacher.field)) throw new Error(`${label}의 분야를 선택해주세요.`)
    if (
      !Number.isInteger(teacher.photoWidth) ||
      teacher.photoWidth < 240 ||
      teacher.photoWidth > 600
    )
      throw new Error('사진 표시 너비를 확인해주세요.')
    if (!Array.isArray(teacher.credentials) || teacher.credentials.length > 10)
      throw new Error('경력 분류는 최대 10개입니다.')
    const labels = new Set()
    const credentials = teacher.credentials.map((group) => {
      const name = requireText(group?.label, '경력 분류', 60)
      if (labels.has(name)) throw new Error('경력 분류 이름이 중복되어 있습니다.')
      labels.add(name)
      if (!Array.isArray(group.items) || group.items.length < 1 || group.items.length > 40)
        throw new Error('경력 분류마다 1~40개 항목을 입력해주세요.')
      const items = group.items.map((item) => requireText(item, '경력 내용', 500))
      if (new Set(items).size !== items.length)
        throw new Error('같은 경력 항목이 중복되어 있습니다.')
      return { label: name, items }
    })
    const source = requireText(teacher.source ?? '', '출처', 500, true)
    if (source && !/^https:\/\//.test(source)) throw new Error('출처는 https 주소로 입력해주세요.')
    const p = teacher.photo
    let photo
    if (p?.upload) {
      const { data, width, height } = p.upload
      if (
        typeof data !== 'string' ||
        !/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(data) ||
        data.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4 + 30
      )
        throw new Error('사진은 2MB 이하의 WebP로 저장해주세요.')
      photo = { upload: { data, width: dimension(width), height: dimension(height) } }
    } else if (ORIGINAL_IDS.has(p?.originalId)) {
      photo = { originalId: p.originalId }
    } else if (p?.file && PHOTO_FILE.test(p.file)) {
      photo = { file: p.file, width: dimension(p.width), height: dimension(p.height) }
    } else throw new Error(`${label}의 사진을 선택해주세요.`)
    return {
      id,
      name: requireText(teacher.name, '한글 이름', 30),
      english: requireText(teacher.english, '영문 이름', 40),
      field: teacher.field,
      role: requireText(teacher.role ?? '', '영문 직책', 100, true),
      koreanRole: requireText(teacher.koreanRole, '직책', 100),
      lessons: requireText(teacher.lessons, '담당 수업', 150),
      description: requireText(teacher.description, '소개', 1000),
      photoWidth: teacher.photoWidth,
      credentials,
      source,
      photo,
    }
  })
}
