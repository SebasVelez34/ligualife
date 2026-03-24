import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAppContext } from '@/context/AppContext'
import { SessionCard } from '@/components/SessionCard'
import type { Session } from '@/types'
import type { StudioData, StudioStudent } from './api/studio'
import styles from '@/styles/Dashboard.module.css'

type Tab = 'agenda' | 'studio'

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const HOURS = ['6am', '7am', '8am', '9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm']

function getInitials(name: string) {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

function formatCOP(amount: number) {
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(1)}M`
  if (amount >= 1000) return `$${Math.round(amount / 1000)}K`
  return `$${amount}`
}

export default function DashboardPage() {
  const session = useRequireAuth()
  const router = useRouter()
  const { setAppState } = useAppContext()

  const [tab, setTab] = useState<Tab>('agenda')
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Studio state
  const [studioData, setStudioData] = useState<StudioData | null>(null)
  const [studioLoading, setStudioLoading] = useState(false)
  const [availability, setAvailability] = useState<boolean[][]>(
    () => Array.from({ length: HOURS.length }, () => Array(DAYS.length).fill(false))
  )

  useEffect(() => {
    if (!session) return
    loadSessions()
  }, [session])

  useEffect(() => {
    if (tab === 'studio' && !studioData && session) loadStudio()
  }, [tab, session])

  async function loadSessions() {
    setLoading(true)
    setError(null)
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res = await fetch(`/api/sessions?teacherId=${session!.teacherId}&teacherName=${encodeURIComponent(session!.name)}&date=${today}`)
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Error al cargar sesiones'); return }
      setSessions(data)
    } catch {
      setError('Error de conexión')
    } finally {
      setLoading(false)
    }
  }

  async function loadStudio() {
    setStudioLoading(true)
    try {
      const res = await fetch(`/api/studio?teacherName=${encodeURIComponent(session!.name)}`)
      const data = await res.json()
      if (res.ok) setStudioData(data)
    } finally {
      setStudioLoading(false)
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

  function toggleCell(row: number, col: number) {
    setAvailability(prev => {
      const next = prev.map(r => [...r])
      next[row][col] = !next[row][col]
      return next
    })
  }

  if (!session) return null

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.greeting}>Bienvenido, {session.name?.split(' ')[0] ?? 'Profesor'}</h1>
        <button className={styles.logoutBtn} onClick={handleLogout}>Salir ↗</button>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${tab === 'agenda' ? styles.tabActive : ''}`}
          onClick={() => setTab('agenda')}
        >
          📅 Agenda
        </button>
        <button
          className={`${styles.tab} ${tab === 'studio' ? styles.tabActive : ''}`}
          onClick={() => setTab('studio')}
        >
          🎒 Mi Studio
        </button>
      </div>

      {/* Agenda Tab */}
      {tab === 'agenda' && (
        <>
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
        </>
      )}

      {/* Mi Studio Tab */}
      {tab === 'studio' && (
        <div className={styles.studioContent}>
          {studioLoading && <div className="spinner" />}

          {!studioLoading && studioData && (
            <>
              {/* Stats row */}
              <div className={styles.statsRow}>
                <div className={`${styles.statCard} ${styles.statGreen}`}>
                  <div className={styles.statLabel}>✅ CLASES EXITOSAS</div>
                  <div className={styles.statValue}>{studioData.completedCount}</div>
                  <div className={styles.statSub}>marcadas como "Seen" este mes</div>
                </div>
                <div className={`${styles.statCard} ${styles.statAmber}`}>
                  <div className={styles.statLabel}>💰 INGRESOS GANADOS</div>
                  <div className={`${styles.statValue} ${styles.statAmberVal}`}>
                    {formatCOP(studioData.earnedCOP)}
                  </div>
                  <div className={styles.statSub}>COP (clases completadas)</div>
                </div>
                <div className={`${styles.statCard} ${styles.statPurple}`}>
                  <div className={styles.statLabel}>📈 PROYECCIÓN FIN DE MES</div>
                  <div className={`${styles.statValue} ${styles.statPurpleVal}`}>
                    {formatCOP(studioData.projectedCOP)}
                  </div>
                  <div className={styles.statSub}>COP si completas todo</div>
                </div>
              </div>

              {/* Tokens + Students row */}
              <div className={styles.midRow}>
                <div className={styles.midCard}>
                  <div className={styles.midCardLabel}>🚨 ALUMNOS CON TOKEN DE REPOSICIÓN</div>
                  <div className={styles.tokensEmpty}>
                    ✅ Ningún alumno con tokens pendientes
                  </div>
                </div>

                <div className={styles.midCard}>
                  <div className={styles.midCardLabel}>👥 MIS ALUMNOS</div>
                  <div className={styles.studentList}>
                    {studioData.students.map((s: StudioStudent) => (
                      <div key={s.id} className={styles.studentRow}>
                        <div className={styles.studentAvatar}>{getInitials(s.name)}</div>
                        <div>
                          <div className={styles.studentName}>{s.name}</div>
                          <div className={styles.studentSub}>{s.level ?? s.vertical ?? 'General'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Weekly availability */}
              <div className={styles.availCard}>
                <div className={styles.availHeader}>
                  <div>
                    <div className={styles.midCardLabel}>📅 DISPONIBILIDAD SEMANAL</div>
                    <div className={styles.availSub}>Haz clic en las celdas para marcar tus horas disponibles.</div>
                  </div>
                  <button className={styles.saveBtn}>Guardar ✓</button>
                </div>
                <div className={styles.availGrid}>
                  <div className={styles.availDayRow}>
                    <div className={styles.availHourLabel} />
                    {DAYS.map(d => (
                      <div key={d} className={styles.availDayLabel}>{d}</div>
                    ))}
                  </div>
                  {HOURS.map((hour, row) => (
                    <div key={hour} className={styles.availDayRow}>
                      <div className={styles.availHourLabel}>{hour}</div>
                      {DAYS.map((_, col) => (
                        <button
                          key={col}
                          className={`${styles.availCell} ${availability[row][col] ? styles.availCellOn : ''}`}
                          onClick={() => toggleCell(row, col)}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
