import { useOutletContext } from 'react-router-dom'
import TeacherRoster from '../components/teachers/TeacherRoster.jsx'
import { TeachersHero, TeachersIntro, TeachersLessons, TeachersContact } from '../components/teachers/TeachersSections.jsx'
import { instructorRoster } from '../data/instructorRoster.js'
import './TeachersPage.css'

export default function TeachersPage() {
  const { onContact } = useOutletContext()
  return <div className="teachers-page"><TeachersHero /><TeachersIntro />
    <TeacherRoster teachers={instructorRoster} />
    <TeachersLessons /><TeachersContact onContact={onContact} />
  </div>
}
