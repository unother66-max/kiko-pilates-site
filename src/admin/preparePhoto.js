import { MAX_PHOTO_BYTES } from './rosterValidation.js'

export async function preparePhoto(file) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  ) {
    throw new Error('20MB 이하 JPG, PNG, WebP 사진을 선택해주세요.')
  }
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1200 / bitmap.width, 3000 / bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const encode = (quality) =>
      new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
    let blob = await encode(0.94)
    if (blob?.size > MAX_PHOTO_BYTES) blob = await encode(0.84)
    if (!blob || blob.type !== 'image/webp' || blob.size > MAX_PHOTO_BYTES)
      throw new Error('사진을 저장하지 못했습니다. 더 작은 사진을 선택해주세요.')
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
    return { upload: { data, width: canvas.width, height: canvas.height } }
  } finally {
    bitmap.close()
  }
}
