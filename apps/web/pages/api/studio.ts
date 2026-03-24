import type { NextApiRequest, NextApiResponse } from 'next'
import { fetchFromAirtable, fetchAirtableRecord } from '@/lib/airtable'

export interface StudioStudent {
  id: string
  name: string
  level?: string
  vertical?: string
}

export interface StudioData {
  completedCount: number
  scheduledCount: number
  earnedCOP: number
  projectedCOP: number
  students: StudioStudent[]
}

const RATE_PER_CLASS = 15000

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const { teacherName } = req.query as { teacherName?: string }
  if (!teacherName) return res.status(400).json({ error: 'teacherName es requerido' })

  try {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`
    const nextMonth = month === 12 ? 1 : month + 1
    const nextYear = month === 12 ? year + 1 : year
    const monthEnd = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`

    const teacherFilter = `FIND('${teacherName}', ARRAYJOIN({Teacher}, ',')) > 0`
    const formula = `AND(${teacherFilter}, IS_AFTER({Scheduled Date/Time}, '${monthStart}'), IS_BEFORE({Scheduled Date/Time}, '${monthEnd}'))`

    const data = await fetchFromAirtable(
      'Sessions',
      `filterByFormula=${encodeURIComponent(formula)}&maxRecords=100`
    )

    const records: any[] = data.records || []

    const completedCount = records.filter(r => r.fields['Status'] === 'Seen').length
    const scheduledCount = records.filter(r => r.fields['Status'] === 'Scheduled').length

    // Unique participant junction IDs across all sessions
    const participantIds = [
      ...new Set(
        records.flatMap(r => (r.fields['Session Participants'] as string[]) ?? [])
      ),
    ]

    // Resolve junction → student IDs
    const studentIds = new Set<string>()
    await Promise.all(
      participantIds.map(async (pid) => {
        const p = await fetchAirtableRecord('Session Participants', pid)
        const sId = (p?.fields?.['Student'] as string[])?.[0]
        if (sId) studentIds.add(sId)
      })
    )

    // Fetch student details
    const students = (
      await Promise.all(
        [...studentIds].map(async (sid) => {
          const s = await fetchAirtableRecord('Students', sid)
          if (!s) return null
          const notes = s.fields['Notes'] as string | undefined
          let level = (s.fields['Level'] as string) || undefined
          if (!level && notes) {
            const m = notes.match(/LEVEL:\s*([^\n,]+)/i)
            if (m) level = m[1].trim()
          }
          return {
            id: s.id,
            name: s.fields['Full Name'] as string,
            level,
            vertical: ((s.fields['Vertical (Lookup)'] as string[]) ?? [])[0] || undefined,
          } as StudioStudent
        })
      )
    ).filter((s): s is StudioStudent => s !== null)

    const studioData: StudioData = {
      completedCount,
      scheduledCount,
      earnedCOP: completedCount * RATE_PER_CLASS,
      projectedCOP: (completedCount + scheduledCount) * RATE_PER_CLASS,
      students,
    }

    return res.status(200).json(studioData)
  } catch (err: any) {
    return res.status(500).json({ error: 'Error al cargar studio', detail: err.message })
  }
}
