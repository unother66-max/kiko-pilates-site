import roster from './instructorRoster.json'
import { teachers } from './teachers.js'

const originalImages = new Map(teachers.map((teacher) => [teacher.id, teacher.image]))

export function resolveInstructor(teacher, photoUrl = (file) => `/images/instructors/${file}`) {
  const { photo, ...profile } = teacher
  let image
  if (photo.originalId) {
    image = originalImages.get(photo.originalId)
  } else {
    const url = photo.upload?.data || photoUrl(photo.file)
    const { width, height } = photo.upload || photo
    image = {
      image: url,
      srcSet: url.startsWith('data:') ? undefined : `${url} ${width}w`,
      width,
      height,
    }
  }
  return { ...profile, image }
}

export const instructorRoster = roster.map((teacher) => resolveInstructor(teacher))
