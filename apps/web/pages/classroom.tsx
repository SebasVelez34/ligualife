import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAppContext } from '@/context/AppContext'
import { ExerciseCard } from '@/components/ExerciseCard'
import { TopicPanel } from '@/components/TopicPanel'
import type { Student, Topic, Exercise } from '@/types'
import styles from '@/styles/Classroom.module.css'

export default function ClassroomPage() {
  const session = useRequireAuth()
  const router = useRouter()
  const { setAppState } = useAppContext()

  const [mounted, setMounted] = useState(false)
  const [student, setStudent] = useState<Student | null>(null)
  const [topic, setTopic] = useState<Topic | null>(null)
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Hydration guard: prevents any client-only code from running during SSR
  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!mounted || !session || !router.isReady) return
    const { sessionId } = router.query as { sessionId?: string }
    if (!sessionId) {
      router.replace('/dashboard')
      return
    }
    loadClassroomData(sessionId)
  }, [mounted, session, router.isReady])

  async function loadClassroomData(sessionId: string) {
    setLoading(true)
    setError(null)

    try {
      // Step 1: resolve session → studentId + topicId
      const sessionRes = await fetch(`/api/session?id=${sessionId}`)
      if (sessionRes.status === 404) {
        router.replace('/dashboard')
        return
      }
      if (!sessionRes.ok) {
        const d = await sessionRes.json()
        setError(d.error || 'Error al cargar sesión')
        return
      }
      const sessionData = await sessionRes.json()
      const { studentId, topicId } = sessionData

      // Step 2: fetch student, topic, exercises in parallel
      const [studentRes, topicRes, exercisesRes] = await Promise.all([
        fetch(`/api/student?id=${studentId}`),
        topicId ? fetch(`/api/topic?id=${topicId}`) : Promise.resolve(null),
        fetch(`/api/exercises?studentId=${studentId}`),
      ])

      const studentData = await studentRes.json()
      if (!studentRes.ok) throw new Error(studentData.error)

      const topicData = topicRes ? await topicRes.json() : null
      const exercisesData = await exercisesRes.json()

      setStudent(studentData)
      setTopic(topicRes?.ok ? topicData : null)
      setExercises(exercisesRes.ok ? exercisesData : [])
      setAppState({ student: studentData, topic: topicData, exercises: exercisesData })
    } catch (err: any) {
      setError(err.message || 'Error al cargar datos de la clase')
    } finally {
      setLoading(false)
    }
  }

  if (!mounted || !session) return null

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={() => router.push('/dashboard')}>
          ← Dashboard
        </button>
        <h1 className={styles.title}>
          {student ? `Clase con ${student.name}` : 'Cargando clase...'}
        </h1>
      </div>

      {loading && <div className="spinner" />}
      {error && <div className="error-message">{error}</div>}

      {!loading && !error && student && (
        <div className={styles.grid}>
          <div>
            <TopicPanel topic={topic} />
          </div>
          <div>
            <h3 style={{ marginBottom: '1rem', color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Ejercicios recientes
            </h3>
            {exercises.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>Sin ejercicios registrados.</p>
            ) : (
              <div className={styles.exercisesList}>
                {exercises.map((ex) => (
                  <ExerciseCard key={ex.id} exercise={ex} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
