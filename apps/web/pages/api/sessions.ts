import type { NextApiRequest, NextApiResponse } from 'next'
import { fetchFromAirtable } from '@/lib/airtable'
import type { Session } from '@/types'

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const { teacherId, teacherName, date } = req.query as { teacherId?: string; teacherName?: string; date?: string }

  if ((!teacherId && !teacherName) || !date) {
    return res.status(400).json({ error: 'teacherId/teacherName y date son requeridos' })
  }
  if (!ISO_DATE_RE.test(date)) {
    return res.status(400).json({ error: 'date debe tener formato YYYY-MM-DD' })
  }

  try {
    // DEBUG: show raw records and formula info
    if (req.query.debug === 'true') {
      const raw = await fetchFromAirtable('Sessions', `filterByFormula=${encodeURIComponent(`{Status} = 'Scheduled'`)}&maxRecords=5`)
      return res.status(200).json({
        _debug: true,
        loginTeacherId: teacherId,
        records: raw.records?.map((r: any) => ({ id: r.id, teacher: r.fields['Teacher'], sessionName: r.fields['Session Name'] }))
      })
    }

    // Filter by teacher record ID using FIND on the linked record array
    const teacherFilter = teacherName
      ? `FIND('${teacherName}', ARRAYJOIN({Teacher}, ',')) > 0`
      : teacherId
        ? `FIND('${teacherId}', ARRAYJOIN({Teacher}, ',')) > 0`
        : ''
    const formula = teacherFilter
      ? `AND(${teacherFilter}, {Status} = 'Scheduled')`
      : `{Status} = 'Scheduled'`
    const params = [
      `filterByFormula=${encodeURIComponent(formula)}`,
      `sort[0][field]=Scheduled Date/Time`,
      `sort[0][direction]=asc`,
    ].join('&')

    const data = await fetchFromAirtable('Sessions', params)
    console.log('[sessions] formula:', formula, '| records returned:', data.records?.length ?? 0)

    const sessions: Session[] = (data.records || []).map((r: any) => ({
      id: r.id,
      teacherId: teacherId as string,
      studentId: (r.fields['Session Participants'] as string[])?.[0] ?? '',
      topicId: (r.fields['Curriculum Topic'] as string[])?.[0] ?? null,
      date: date as string,
      time: r.fields['Scheduled Date/Time']
        ? new Date(r.fields['Scheduled Date/Time']).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
      status: r.fields['Status'] as string,
      sessionName: r.fields['Session Name'] as string ?? '',
    }))

    return res.status(200).json(sessions)
  } catch (err: any) {
    console.error('[sessions] error:', err.message)
    return res.status(500).json({ error: 'Error al obtener sesiones', detail: err.message })
  }
}
