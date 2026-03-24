import type { NextApiRequest, NextApiResponse } from 'next'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY!

export interface Slide {
  title: string
  content: string
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { studentName, level, vertical, interests, topicName, ldsFormula, aiContext } = req.body as {
    studentName?: string
    level?: string
    vertical?: string
    interests?: string
    topicName?: string
    ldsFormula?: string
    aiContext?: string
  }

  if (!topicName) return res.status(400).json({ error: 'topicName es requerido' })

  const prompt = `
You are an elite English coach generating dark-theme classroom slides for a language student.

STUDENT: ${studentName || 'Alumno'} | LEVEL: ${level || 'B2'} | VERTICAL: ${vertical || 'General'}
TOPIC: ${topicName} | INTERESTS: ${interests || 'General'}
LDS FORMULA: ${ldsFormula || 'S + T + A'}
CONTEXT: ${aiContext || ''}

YOUR OUTPUT MUST BE 4 SLIDES using EXACTLY this marker format:
[[SLIDE_1: Logic Decoder]]
[[SLIDE_2: Colombian Filter]]
[[SLIDE_3: Real-Life Chunks]]
[[SLIDE_4: Discussion & Context]]

STRICT RULES FOR ALL HTML:
- Use only inline styles
- Background colors: rgba(255,255,255,0.03) for cards
- Text colors: #e2e8f0 primary, #94a3b8 secondary
- Accent: #f59e0b (amber) for highlights
- Border: 1px solid rgba(255,255,255,0.08)
- Border radius: 10px for cards, 6px for small elements
- Font size: 0.9rem base, 0.82rem small
- No external images or icons

SLIDE CONTENT RULES:
- SLIDE_1 (Logic Decoder): Explain the grammar/topic concept. Show the LDS formula "${ldsFormula || 'S + T + A'}" in a highlighted box. Provide 2 clear examples in a small grid.
- SLIDE_2 (Colombian Filter): Table with 3+ rows of common Spanish-speaker errors vs correct English. Use red (rgba(239,68,68,0.1)) for errors, green (rgba(16,185,129,0.1)) for corrections.
- SLIDE_3 (Real-Life Chunks): 6 power phrases/chunks related to "${vertical || 'General'}" context. Each with brief Spanish context note.
- SLIDE_4 (Discussion & Context): 2 conversation questions personalized to (${interests || 'general topics'}) + 1 relevant news headline + 1 LDS tactical mission.

Output only the 4 slide blocks with their HTML content. No additional text outside the markers.
`

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    )

    if (!geminiRes.ok) {
      const err = await geminiRes.json()
      return res.status(502).json({ error: 'Gemini error', detail: err })
    }

    const geminiData = await geminiRes.json()
    const rawText: string = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? ''

    const slides = parseSlides(rawText)
    return res.status(200).json({ slides, rawText })
  } catch (err: any) {
    return res.status(500).json({ error: 'Error generando slides', detail: err.message })
  }
}

function parseSlides(text: string): Slide[] {
  const slides: Slide[] = []
  const sections = text.split(/\[\[SLIDE_\d+:\s*(.*?)\]\]/)

  for (let i = 1; i < sections.length; i += 2) {
    const title = sections[i].trim()
    const content = sections[i + 1]?.trim() || ''
    slides.push({ title, content })
  }

  if (slides.length === 0) {
    slides.push({ title: 'Sugerencia Express', content: text })
  }

  return slides
}
