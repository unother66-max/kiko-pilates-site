import { useEffect, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server.browser'
import { resolveInstructor } from '../data/instructorRoster.js'
import TeacherRoster from '../components/teachers/TeacherRoster.jsx'
import { preparePhoto } from './preparePhoto.js'
import { validateRoster } from './rosterValidation.js'
import logo from '../assets/brand/kiko-logo-wordmark-tight.png'

const endpoint = '/admin/api/roster'
const groupNames = { PILATES: '필라테스', BALLET: '성인발레' }
const photoUrl = (file) => `/admin/api/photo?file=${encodeURIComponent(file)}`
const normalize = (roster) =>
  ['PILATES', 'BALLET'].flatMap((field) => roster.filter((t) => t.field === field))

async function requestRoster(options) {
  const response = await fetch(endpoint, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
  })
  if (response.redirected || response.status === 401 || response.status === 403)
    throw new Error('로그인 세션을 확인해주세요. 페이지를 다시 열어 로그인할 수 있습니다.')
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('관리자 API를 사용할 수 없습니다. 배포 및 로그인 설정을 확인해주세요.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '요청을 처리하지 못했습니다.')
  return result
}

function blankTeacher(field) {
  return {
    id: crypto.randomUUID(),
    field,
    name: '',
    english: '',
    role: '',
    koreanRole: field === 'PILATES' ? '필라테스 강사' : '성인발레 강사',
    lessons: '',
    description: '',
    photoWidth: 460,
    credentials: [],
    source: '',
    photo: null,
  }
}

function ProfileForm({ teacher, change, disabled, onPhotoBusy }) {
  const [photoLoading, setPhotoLoading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const set = (key, value) => change({ ...teacher, [key]: value })
  const photo = teacher.photo ? resolveInstructor(teacher, photoUrl).image : null
  async function upload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setPhotoLoading(true)
    onPhotoBusy(true)
    setPhotoError('')
    try {
      set('photo', await preparePhoto(file))
    } catch (error) {
      setPhotoError(error.message)
    } finally {
      setPhotoLoading(false)
      onPhotoBusy(false)
      event.target.value = ''
    }
  }
  function updateGroup(index, patch) {
    set(
      'credentials',
      teacher.credentials.map((group, i) => (i === index ? { ...group, ...patch } : group)),
    )
  }
  return (
    <fieldset className="admin-form" disabled={disabled || photoLoading}>
      <legend>{teacher.name || '새 강사'} 프로필</legend>
      <div className="admin-photo-edit">
        {photo ? (
          <img src={photo.image} alt={`${teacher.name || '새 강사'} 사진`} />
        ) : (
          <div className="admin-photo-empty">사진을 등록해주세요</div>
        )}
        <div>
          <label>
            프로필 사진
            <input
              aria-label="프로필 사진"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={upload}
            />
          </label>
          <p>
            JPG·PNG·WebP · 최대 20MB
            <br />
            원본 비율 유지, WebP로 저장합니다.
          </p>
          {photoLoading && <p role="status">사진 준비 중…</p>}
          {photoError && <p role="alert">{photoError}</p>}
        </div>
      </div>
      <div className="admin-fields">
        <label>
          한글 이름
          <input
            value={teacher.name}
            onChange={(e) => set('name', e.target.value)}
            maxLength={30}
          />
        </label>
        <label>
          영문 이름
          <input
            value={teacher.english}
            onChange={(e) => set('english', e.target.value)}
            maxLength={40}
          />
        </label>
        <label>
          분야
          <select value={teacher.field} onChange={(e) => set('field', e.target.value)}>
            {Object.entries(groupNames).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          직책
          <input value={teacher.koreanRole} onChange={(e) => set('koreanRole', e.target.value)} />
        </label>
        <label className="admin-wide">
          담당 수업
          <input
            value={teacher.lessons}
            onChange={(e) => set('lessons', e.target.value)}
            placeholder="예: 1:1 PRIVATE PILATES"
          />
        </label>
        <label className="admin-wide">
          소개
          <textarea
            aria-label="소개"
            value={teacher.description}
            onChange={(e) => set('description', e.target.value)}
            rows={4}
            maxLength={1000}
          />
        </label>
      </div>
      <div className="admin-credentials">
        <h3>학력 · 경력 · 자격</h3>
        {teacher.credentials.map((group, index) => (
          <div className="admin-credential" key={index}>
            <div className="admin-credential-header">
              <label>
                분류
                <input
                  value={group.label}
                  onChange={(e) => updateGroup(index, { label: e.target.value })}
                  placeholder="EDUCATION / CAREER / CERTIFICATION"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  set(
                    'credentials',
                    teacher.credentials.filter((_, i) => i !== index),
                  )
                }
              >
                분류 삭제
              </button>
            </div>
            <label>
              항목 (줄마다 하나씩)
              <textarea
                aria-label="항목 (줄마다 하나씩)"
                rows={Math.max(3, group.items.length + 1)}
                value={group.items.join('\n')}
                onChange={(e) => updateGroup(index, { items: e.target.value.split('\n') })}
              />
            </label>
          </div>
        ))}
        <button
          type="button"
          onClick={() => set('credentials', [...teacher.credentials, { label: '', items: [''] }])}
        >
          + 경력 분류 추가
        </button>
      </div>
    </fieldset>
  )
}

export default function AdminApp() {
  const [roster, setRoster] = useState(null)
  const [revision, setRevision] = useState('')
  const [email, setEmail] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [mode, setMode] = useState('edit')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [previewMobile, setPreviewMobile] = useState(false)

  function loadData(data) {
    const sorted = normalize(data.roster)
    setRoster(sorted)
    setRevision(data.revision)
    setEmail(data.email)
    setSelectedId(sorted[0]?.id || null)
    setDirty(false)
  }
  useEffect(() => {
    let active = true
    requestRoster()
      .then((data) => {
        if (active) loadData(data)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function update(next) {
    setRoster(normalize(next))
    setDirty(true)
    setNotice('')
    setError('')
  }
  const selected = roster?.find((t) => t.id === selectedId)
  function move(id, direction) {
    const index = roster.findIndex((t) => t.id === id)
    const next = [...roster]
    const other = index + direction
    if (!next[other] || next[other].field !== next[index].field) return
    const teacher = next[index]
    next[index] = next[other]
    next[other] = teacher
    update(next)
  }
  function add(field) {
    const teacher = blankTeacher(field)
    update([...roster, teacher])
    setSelectedId(teacher.id)
    setMode('edit')
  }
  function remove() {
    if (
      !selected ||
      !window.confirm(
        `${selected.name || '새 강사'} 프로필을 목록에서 삭제할까요? 게시 전까지 실제 사이트에는 반영되지 않습니다.`,
      )
    )
      return
    const next = roster.filter((t) => t.id !== selected.id)
    update(next)
    setSelectedId(next[0]?.id || null)
  }
  async function reload() {
    if (dirty && !window.confirm('저장하지 않은 수정 내용을 버리고 최신 목록을 불러올까요?')) return
    setBusy(true)
    setError('')
    try {
      loadData(await requestRoster())
      setNotice('최신 목록을 불러왔습니다.')
      setMode('edit')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  function validated() {
    return validateRoster(
      roster.map((t) => ({
        ...t,
        credentials: t.credentials.map((g) => ({
          ...g,
          items: g.items.map((s) => s.trim()).filter(Boolean),
        })),
      })),
    )
  }
  function preview() {
    try {
      setRoster(validated())
      setError('')
      setMode('preview')
    } catch (e) {
      setError(e.message)
    }
  }
  async function publish() {
    try {
      const next = validated()
      if (!window.confirm('현재 강사진 목록을 게시할까요? 사이트 자동 배포가 시작됩니다.')) return
      setBusy(true)
      setError('')
      setNotice('게시 요청 중…')
      const result = await requestRoster({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, roster: next }),
      })
      loadData(result)
      setNotice(result.message)
      setMode('edit')
    } catch (e) {
      setError(e.message)
      setNotice('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="kiko-admin">
      <header className="admin-header">
        <img src={logo} alt="KIKO PILATES & BALLET" />
        <div>
          <h1>강사진 관리</h1>
          <p>INSTRUCTORS · 운영자 전용</p>
        </div>
        <div className="admin-account">
          {email && <span>{email}</span>}
          <a href="/instructors" target="_blank" rel="noreferrer">
            공개 페이지 ↗
          </a>
          {email && <a href="/cdn-cgi/access/logout">로그아웃</a>}
        </div>
      </header>
      {error && (
        <p className="admin-message admin-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-message" role="status">
          {notice}
        </p>
      )}
      {!roster ? (
        <div className="admin-loading">
          <p>
            {error ? '인증된 운영자만 강사진을 관리할 수 있습니다.' : '강사진 목록을 불러오는 중…'}
          </p>
          {error && <button onClick={() => window.location.reload()}>다시 접속</button>}
        </div>
      ) : (
        <>
          <div className="admin-toolbar">
            <span>
              {roster.length}명 · {dirty ? '게시되지 않은 변경사항 있음' : '최신 저장 목록'}
            </span>
            <div>
              <button disabled={busy} onClick={reload}>
                새로 불러오기
              </button>
              <button
                disabled={busy}
                onClick={() => (mode === 'preview' ? setMode('edit') : preview())}
              >
                {mode === 'preview' ? '수정으로 돌아가기' : '미리보기'}
              </button>
              <button className="admin-primary" disabled={busy || !dirty} onClick={publish}>
                {busy ? '처리 중…' : '게시하기'}
              </button>
            </div>
          </div>
          {mode === 'preview' ? (
            <div className="admin-preview">
              <div className="admin-preview-controls">
                <p>실제 강사진 디자인 미리보기</p>
                <button onClick={() => setPreviewMobile(false)} aria-pressed={!previewMobile}>
                  PC
                </button>
                <button onClick={() => setPreviewMobile(true)} aria-pressed={previewMobile}>
                  모바일
                </button>
              </div>
              <iframe
                sandbox="allow-same-origin"
                title="강사진 미리보기"
                className={previewMobile ? 'admin-preview-mobile' : ''}
                srcDoc={previewDocument(roster)}
              />
            </div>
          ) : (
            <div className="admin-workspace">
              <aside className="admin-list">
                <h2>강사진 목록</h2>
                {Object.entries(groupNames).map(([field, name]) => {
                  const group = roster.filter((t) => t.field === field)
                  return (
                    <section key={field}>
                      <div className="admin-group-heading">
                        <h3>
                          {name} ({group.length})
                        </h3>
                        <button disabled={busy} onClick={() => add(field)}>
                          + 추가
                        </button>
                      </div>
                      {group.map((teacher, index) => (
                        <div
                          className={`admin-list-row ${teacher.id === selectedId ? 'admin-selected' : ''}`}
                          key={teacher.id}
                        >
                          <button
                            className="admin-select"
                            onClick={() => setSelectedId(teacher.id)}
                            disabled={busy}
                          >
                            {teacher.name || '새 강사'}
                            <small>{teacher.english}</small>
                          </button>
                          <button
                            aria-label={`${teacher.name || '새 강사'} 위로`}
                            disabled={busy || index === 0}
                            onClick={() => move(teacher.id, -1)}
                          >
                            ↑
                          </button>
                          <button
                            aria-label={`${teacher.name || '새 강사'} 아래로`}
                            disabled={busy || index === group.length - 1}
                            onClick={() => move(teacher.id, 1)}
                          >
                            ↓
                          </button>
                        </div>
                      ))}
                    </section>
                  )
                })}
              </aside>
              <div className="admin-editor">
                {selected ? (
                  <>
                    <ProfileForm
                      key={selected.id}
                      teacher={selected}
                      change={(next) => update(roster.map((t) => (t.id === next.id ? next : t)))}
                      disabled={busy}
                      onPhotoBusy={setBusy}
                    />
                    <button className="admin-delete" disabled={busy} onClick={remove}>
                      이 강사 삭제
                    </button>
                  </>
                ) : (
                  <p>목록에서 강사를 추가하거나 선택해주세요.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </main>
  )
}

// Render the actual profile components in a separate document so responsive CSS
// uses the preview viewport width, rather than the administrator window width.
function previewDocument(roster) {
  const css = [...document.querySelectorAll('link[rel="stylesheet"], style')]
    .map((el) => el.outerHTML)
    .join('')
  const markup = renderToStaticMarkup(
    <div className="teachers-page">
      <TeacherRoster teachers={roster.map((t) => resolveInstructor(t, photoUrl))} />
    </div>,
  )
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css}<style>body{margin:0}.teachers-page{padding-top:32px!important}</style></head><body>${markup}</body></html>`
}
