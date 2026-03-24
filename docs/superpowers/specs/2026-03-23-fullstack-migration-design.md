# LinguaLife — Migración Fullstack

**Fecha:** 2026-03-23
**Estado:** Aprobado

## Contexto

LinguaLife es un dashboard para profesores de idiomas. Actualmente es una app frontend-only (HTML/CSS/JS vanilla) que accede a Airtable directamente desde el browser, exponiendo la API key en el código cliente.

**Objetivo:** migrar a un monorepo Next.js fullstack desplegable en Vercel, con el backend actuando como proxy seguro hacia Airtable.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Next.js (React) + CSS Modules |
| Backend | Next.js API Routes (Vercel Serverless Functions) |
| Base de datos | Airtable (sin migración de datos) |
| Deploy | Vercel |
| Lenguaje | TypeScript |

## Estructura del monorepo

```
LinguaLife-main/
├── apps/
│   └── web/                        ← Next.js app
│       ├── pages/
│       │   ├── index.tsx           ← Login con PIN
│       │   ├── dashboard.tsx       ← Vista principal del profesor
│       │   └── classroom.tsx       ← Vista de clase activa
│       ├── pages/api/
│       │   ├── sessions.ts         ← GET /api/sessions
│       │   ├── teacher/
│       │   │   └── validate.ts     ← POST /api/teacher/validate
│       │   ├── student.ts          ← GET /api/student
│       │   ├── topic.ts            ← GET /api/topic
│       │   └── exercises.ts        ← GET /api/exercises
│       ├── components/
│       │   ├── SessionCard.tsx
│       │   ├── ExerciseCard.tsx
│       │   ├── TopicPanel.tsx
│       │   └── PinInput.tsx
│       ├── context/
│       │   └── AppContext.tsx      ← Estado global (reemplaza state.js)
│       ├── lib/
│       │   └── airtable.ts         ← Cliente Airtable (solo server-side)
│       ├── styles/                 ← CSS Modules (glassmorphism portado)
│       ├── public/
│       ├── next.config.js
│       ├── tsconfig.json
│       └── package.json
├── dashboard/                      ← código original (referencia, no se modifica)
├── docs/
└── package.json                    ← workspace root (npm workspaces)
```

## Backend — API Routes

### Cliente Airtable (`lib/airtable.ts`)

Módulo exclusivo del servidor. Lee credenciales desde variables de entorno de Vercel.

```typescript
const BASE_ID = process.env.AIRTABLE_BASE_ID
const API_KEY = process.env.AIRTABLE_API_KEY

export async function fetchFromAirtable(table: string, params = '') {
  const res = await fetch(
    `https://api.airtable.com/v0/${BASE_ID}/${table}?${params}`,
    { headers: { Authorization: `Bearer ${API_KEY}` } }
  )
  if (!res.ok) throw new Error(`Airtable error: ${res.status}`)
  return res.json()
}
```

### Endpoints

| Route | Método | Descripción | Equivalente actual |
|---|---|---|---|
| `/api/sessions` | GET | Sesiones del día para un profesor | `fetchSessions()` |
| `/api/teacher/validate` | POST | Valida PIN del profesor | `validateTeacherPIN()` |
| `/api/student` | GET | Datos de un estudiante | `fetchStudent()` |
| `/api/topic` | GET | Tópico curricular | `fetchTopic()` |
| `/api/exercises` | GET | Ejercicios recientes | `fetchRecentExercises()` |

### Variables de entorno

```
AIRTABLE_API_KEY=<clave secreta>
AIRTABLE_BASE_ID=<id de la base>
```

Se configuran en el dashboard de Vercel. **Nunca se commitean al repo.**

## Frontend — Páginas y Componentes

### Páginas

| Página | Descripción |
|---|---|
| `pages/index.tsx` | Pantalla de login. Input de PIN → `POST /api/teacher/validate` → redirect a dashboard |
| `pages/dashboard.tsx` | Vista principal. Lista sesiones del día. Ruta protegida. |
| `pages/classroom.tsx` | Vista de clase activa. Muestra estudiante, ejercicios y tópico. Ruta protegida. |

### Componentes

- **`PinInput`** — input numérico para autenticación del profesor
- **`SessionCard`** — tarjeta de sesión con hora, estudiante y estado
- **`ExerciseCard`** — ejercicio individual con nivel y descripción
- **`TopicPanel`** — panel lateral con tópico curricular activo

### Estado global (`context/AppContext.tsx`)

Reemplaza `state.js`. Expone:

```typescript
interface AppState {
  teacher: Teacher | null
  currentSession: Session | null
  student: Student | null
  topic: Topic | null
  exercises: Exercise[]
}
```

### Estilos

CSS Modules con glassmorphism portado del diseño actual. El look visual se mantiene idéntico. Fuentes: Inter + Outfit (Google Fonts, ya en uso).

### Autenticación

- PIN validado en `/api/teacher/validate`
- Token de sesión guardado en `sessionStorage`
- Rutas protegidas redirigen a `/` si no hay sesión activa

## Flujo de datos

```
Browser (React page)
  → fetch /api/*
    → Vercel Serverless Function
      → Airtable REST API
        → respuesta JSON
          → React state (Context)
            → re-render
```

## Criterios de éxito del MVP

- [ ] Login con PIN funciona igual que hoy
- [ ] Dashboard muestra sesiones del día
- [ ] Vista classroom muestra estudiante, ejercicios y tópico
- [ ] API key de Airtable nunca expuesta al cliente
- [ ] Deploy exitoso en Vercel con un solo comando
- [ ] El código original en `dashboard/` permanece intacto

## Fuera de scope (MVP)

- Migración de base de datos (Airtable se mantiene)
- Tests automatizados
- Sistema de roles o permisos adicionales
- Internacionalización
