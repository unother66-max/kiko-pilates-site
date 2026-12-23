import TeacherProfile from './TeacherProfile.jsx'

export default function TeacherRoster({ teachers }) {
  return ['PILATES', 'BALLET'].map((field, groupIndex) => (
    <section
      key={field}
      className="teachers-profiles teachers-container"
      aria-labelledby={`teachers-${field.toLowerCase()}-title`}
    >
      <header className="teachers-group-heading">
        <p className="teachers-eyebrow">0{groupIndex + 1} / MEET THE TEAM</p>
        <h2 id={`teachers-${field.toLowerCase()}-title`} className="teachers-display">
          {field}
        </h2>
        <p>{field === 'PILATES' ? '필라테스 강사진' : '성인발레 강사진'}</p>
      </header>
      {teachers
        .filter((teacher) => teacher.field === field)
        .map((teacher) => (
          <TeacherProfile key={teacher.id} teacher={teacher} index={teachers.indexOf(teacher)} />
        ))}
    </section>
  ))
}
