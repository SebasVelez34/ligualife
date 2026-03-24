import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAppContext } from '@/context/AppContext'
import { SessionCard } from '@/components/SessionCard'
import type { Session } from '@/types'
import styles from '@/styles/Dashboard.module.css'

export default function DashboardPage() {
  const session = useRequireAuth()
  const router = useRouter()
  const { setAppState } = useAppContext()

  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    loadSessions()
  }, [session])

  async function loadSessions() {
    setLoading(true)
    setError(null)
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res = await fetch(`/api/sessions?teacherId=${session!.teacherId}&date=${today}`)
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Error al cargar sesiones')
        return
      }
      setSessions(data)
    } catch {
      setError('Error de conexión')
    } finally {
      setLoading(false)
    }
  }

  function handleSessionClick(s: Session) {
    setAppState({ currentSession: s })
    router.push(`/classroom?sessionId=${s.id}`)
  }

  function handleLogout() {
    sessionStorage.removeItem('lingualife_session')
    router.replace('/')
  }

  if (!session) return null

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.greeting}>Bienvenido, {session.name.split(' ')[0]}</h1>
        <button className={styles.logoutBtn} onClick={handleLogout}>Salir</button>
      </div>

      {loading && <div className="spinner" />}
      {error && <div className="error-message">{error}</div>}

      {!loading && !error && (
        <div className={styles.sessionGrid}>
          {sessions.length === 0 ? (
            <p className={styles.emptyState}>No tienes sesiones programadas para hoy.</p>
          ) : (
            sessions.map((s) => (
              <SessionCard key={s.id} session={s} onClick={handleSessionClick} />
            ))
          )}
        </div>
      )}
    </div>
  )
}
