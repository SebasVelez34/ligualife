import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import type { Student, Topic } from '@/types'
import type { Slide } from './api/generate-slides'
import type { TopicProgress } from './api/student-progress'
import styles from '@/styles/Classroom.module.css'

type Phase = 'warmup' | 'core' | 'download'

export default function ClassroomPage() {
  const session = useRequireAuth()
  const router = useRouter()

  const [mounted, setMounted] = useState(false)
  const [student, setStudent] = useState<Student | null>(null)
  const [topic, setTopic] = useState<Topic | null>(null)
  const [sessionName, setSessionName] = useState('')
  const [phase, setPhase] = useState<Phase>('warmup')
  const [progress, setProgress] = useState<TopicProgress[]>([])
  const [slides, setSlides] = useState<Slide[]>([])
  const [slideIndex, setSlideIndex] = useState(0)
  const [generatingSlides, setGeneratingSlides] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!mounted || !session || !router.isReady) return
    const { sessionId } = router.query as { sessionId?: string }
    if (!sessionId) { router.replace('/dashboard'); return }
    loadClassroomData(sessionId)
  }, [mounted, session, router.isReady])

  async function loadClassroomData(sessionId: string) {
    setLoading(true)
    setError(null)
    try {
      const sessionRes = await fetch(`/api/session?id=${sessionId}`)
      if (sessionRes.status === 404) { router.replace('/dashboard'); return }
      if (!sessionRes.ok) { const d = await sessionRes.json(); setError(d.error); return }
      const sessionData = await sessionRes.json()
      setSessionName(sessionData.sessionName || '')

      const { studentId, topicId } = sessionData

      const [studentRes, topicRes] = await Promise.all([
        studentId ? fetch(`/api/student?id=${studentId}`) : Promise.resolve(null),
        topicId ? fetch(`/api/topic?id=${topicId}`) : Promise.resolve(null),
      ])

      let studentData = null
      if (studentRes?.ok) { studentData = await studentRes.json(); setStudent(studentData) }
      if (topicRes?.ok) setTopic(await topicRes.json())

      if (studentData?.progressIds?.length) {
        const progressRes = await fetch(`/api/student-progress?ids=${studentData.progressIds.join(',')}`)
        if (progressRes.ok) setProgress(await progressRes.json())
      }
    } catch (err: any) {
      setError(err.message || 'Error al cargar datos')
    } finally {
      setLoading(false)
    }
  }

  async function generateSlides() {
    if (!topic) return
    setGeneratingSlides(true)
    try {
      const res = await fetch('/api/generate-slides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: student?.name,
          level: student?.level,
          vertical: student?.vertical,
          interests: student?.interests,
          topicName: topic.title,
          ldsFormula: topic.ldsFormula,
          aiContext: topic.aiContext,
        }),
      })
      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error + (errData.detail ? `: ${JSON.stringify(errData.detail)}` : ''))
      }
      const data = await res.json()
      setSlides(data.slides)
      setSlideIndex(0)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setGeneratingSlides(false)
    }
  }

  function handlePhaseChange(p: Phase) {
    setPhase(p)
    if (p === 'core' && slides.length === 0) generateSlides()
  }

  function getInitials(name: string) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  }

  if (!mounted || !session) return null

  const studentName = student?.name?.split(' ')[0] ?? 'el alumno'
  const vertical = student?.vertical ?? 'General'
  const doneTopic = topic?.title ?? 'el tema anterior'

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={() => router.push('/dashboard')}>← Dashboard</button>
        <h1 className={styles.title}>{sessionName || (student ? `Clase con ${student.name}` : 'Cargando...')}</h1>
        <button className={styles.finalizeBtn}>Finalizar Clase</button>
      </div>

      {loading && <div className="spinner" />}
      {error && <div className="error-message">{error}</div>}

      {!loading && (
        <div className={styles.classroomGrid}>
          {/* Student Sidebar */}
          <aside className={styles.sidebar}>
            <div className={styles.avatarCircle}>
              <span>{student ? getInitials(student.name) : '?'}</span>
            </div>
            <div className={styles.studentName}>{student?.name ?? 'Alumno'}</div>
            {student?.level && (
              <div className={styles.levelBadge}>Nivel {student.level}</div>
            )}

            <div className={styles.sidebarSection}>
              <div className={styles.sidebarLabel}>Vertical</div>
              <div className={styles.tagRow}>
                <span className={styles.tag}>{vertical}</span>
              </div>
            </div>

            {student?.interests && (
              <div className={styles.sidebarSection}>
                <div className={styles.sidebarLabel}>Intereses</div>
                <div className={styles.tagRow}>
                  {student.interests.split(',').map(i => i.trim()).filter(Boolean).map(i => (
                    <span key={i} className={styles.tag}>{i}</span>
                  ))}
                </div>
              </div>
            )}

            {topic && (
              <div className={styles.sidebarSection}>
                <div className={styles.sidebarLabel}>Tópico Curricular</div>
                <div className={styles.topicCard}>
                  <div className={styles.topicTitle}>{topic.title}</div>
                  {topic.level && <div className={styles.topicMeta}>#{topic.order ?? ''} · {topic.level}</div>}
                </div>
              </div>
            )}

            {progress.length > 0 && (
              <div className={styles.sidebarSection}>
                <div className={styles.sidebarLabel}>🎖 Progreso &amp; Administración</div>
                <div className={styles.progressList}>
                  {progress.map((p) => (
                    <div key={p.topicId} className={styles.progressItem}>
                      <div className={`${styles.progressDot} ${
                        p.status === 'Completed' ? styles.dotDone :
                        p.status === 'In progress' ? styles.dotCurrent :
                        styles.dotPending
                      }`} />
                      <div className={styles.progressText}>
                        <div>{p.topicName}</div>
                        <small className={styles.progressStatus}>
                          {p.status === 'Completed' ? '✓ Completado' :
                           p.status === 'In progress' ? '▶ En curso' :
                           '○ Pendiente'}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.tokensBox}>
              <span className={styles.tokensLabel}>Tokens de Reposición</span>
              <span className={styles.tokensCount}>0</span>
            </div>
          </aside>

          {/* Main Content */}
          <main className={styles.main}>
            {/* Phase Tabs */}
            <div className={styles.phaseTabs}>
              <button
                className={`${styles.phaseTab} ${phase === 'warmup' ? styles.phaseTabActive : ''}`}
                onClick={() => handlePhaseChange('warmup')}
              >
                🔥 Warm-up <span className={styles.phaseDuration}>7:00</span>
              </button>
              <button
                className={`${styles.phaseTab} ${phase === 'core' ? styles.phaseTabActive : ''}`}
                onClick={() => handlePhaseChange('core')}
              >
                📚 Core <span className={styles.phaseDuration}>45:00</span>
              </button>
              <button
                className={`${styles.phaseTab} ${phase === 'download' ? styles.phaseTabActive : ''}`}
                onClick={() => handlePhaseChange('download')}
              >
                ✅ Download <span className={styles.phaseDuration}>8:00</span>
              </button>
            </div>

            {/* Phase Content */}
            {phase === 'warmup' && (
              <div className={styles.phaseContent}>
                <div className={styles.instruction}>
                  ⏱ 7 min · Reactiva el motor de <strong>{studentName}</strong> en su contexto de <strong>{vertical}</strong>.
                </div>

                <div className={styles.card}>
                  <div className={styles.cardLabel}>🔥 Reactivación — Tema Anterior</div>
                  <p>Último tema visto: <strong>{doneTopic}</strong></p>
                  <div className={styles.quoteBox}>
                    <strong>Pregunta de Arranque:</strong><br />
                    <em>"Tell me one thing that happened at work this week — try to use [{doneTopic}] in your answer."</em>
                  </div>
                </div>

                <div className={styles.card}>
                  <div className={styles.cardLabel}>🎯 Sniper Drill (30 seg)</div>
                  <p className={styles.textSecondary}>Corrige un error típico antes de arrancar el Core:</p>
                  <div className={styles.drillGrid}>
                    <div className={styles.drillError}>
                      <span className={styles.drillErrorLabel}>✗ Error Típico</span>
                      <em>"I am working here since 3 years."</em>
                    </div>
                    <div className={styles.drillCorrect}>
                      <span className={styles.drillCorrectLabel}>✓ Versión LDS</span>
                      <em>"I have been working here for 3 years."</em>
                    </div>
                  </div>
                </div>

                <div className={styles.card}>
                  <div className={styles.cardLabel}>⚡ Micro-Pregunta de Contexto</div>
                  <p className={styles.textSecondary}>
                    ¿Qué situación de tu semana en <strong>{vertical}</strong> podemos usar hoy como ejemplo para practicar <strong>{topic?.title ?? 'el tema'}</strong>?
                  </p>
                </div>
              </div>
            )}

            {phase === 'core' && (
              <div className={styles.phaseContent}>
                <div className={styles.instruction}>
                  ⏱ 45 min · Material de Clase (Interactive Slides)
                </div>

                {generatingSlides && (
                  <div className={styles.card} style={{ textAlign: 'center', padding: '2rem' }}>
                    <div className="spinner" />
                    <p className={styles.textSecondary} style={{ marginTop: '1rem' }}>Generando slides con IA...</p>
                  </div>
                )}

                {!generatingSlides && slides.length === 0 && (
                  <div className={styles.card} style={{ textAlign: 'center' }}>
                    <p className={styles.textSecondary}>No hay slides generados.</p>
                    <button className={styles.generateBtn} onClick={generateSlides}>Generar Slides</button>
                  </div>
                )}

                {slides.length > 0 && (
                  <>
                    <div className={styles.slideNav}>
                      {slides.map((s, i) => (
                        <button
                          key={i}
                          className={`${styles.slideNavBtn} ${i === slideIndex ? styles.slideNavBtnActive : ''}`}
                          onClick={() => setSlideIndex(i)}
                        >
                          {i + 1}. {s.title}
                        </button>
                      ))}
                      <button className={styles.iterateBtn} onClick={generateSlides} title="Regenerar slides">↻ Iterar</button>
                    </div>
                    <div
                      className={styles.slideContent}
                      dangerouslySetInnerHTML={{ __html: slides[slideIndex]?.content ?? '' }}
                    />
                  </>
                )}
              </div>
            )}

            {phase === 'download' && (
              <div className={styles.phaseContent}>
                <div className={styles.instruction}>
                  ⏱ 8 min · ¡Buen trabajo, <strong>{studentName}</strong>! Cierra la clase con energía positiva.
                </div>

                <div className={styles.card}>
                  <div className={styles.cardLabel}>🏆 Win del Día</div>
                  <p className={styles.textSecondary}>
                    Pide a {studentName} que identifique una cosa que hoy entendió mejor o usó correctamente de <strong>{topic?.title ?? 'el tema'}</strong>.
                  </p>
                </div>

                <div className={styles.card}>
                  <div className={styles.cardLabel}>💬 Expresión de la Semana</div>
                  <p className={styles.textSecondary}>
                    Elige una frase de las chunks de hoy que {studentName} pueda usar esta semana en su contexto de <strong>{vertical}</strong>.
                  </p>
                </div>

                <div className={styles.card}>
                  <div className={styles.cardLabel}>📬 Pocket Coach Preview</div>
                  <p className={styles.textSecondary}>
                    El Pocket Coach enviará ejercicios sobre <strong>{topic?.title ?? 'el tema de hoy'}</strong>. Anima a {studentName} a responderlos antes de la próxima clase.
                  </p>
                </div>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  )
}
