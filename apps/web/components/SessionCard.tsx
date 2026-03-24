import type { Session } from '@/types'
import styles from './SessionCard.module.css'

interface Props {
  session: Session
  onClick: (session: Session) => void
}

export function SessionCard({ session, onClick }: Props) {
  return (
    <div className={`glass ${styles.card}`} onClick={() => onClick(session)} role="button">
      <div className={styles.info}>
        <h4 className={styles.name}>{session.sessionName || 'Sesión'}</h4>
        <span className={styles.time}>{session.time}</span>
      </div>
      <span className={`${styles.status} ${styles[session.status.toLowerCase()]}`}>
        {session.status}
      </span>
    </div>
  )
}
