# StudyFlow

StudyFlow is an AI-assisted study app built with React, Spring Boot, Supabase, and OpenAI. Users can organise notes into folders, share study material with friends, parse PDFs, and generate summaries, flashcards, and quizzes from their content.

## Stack

- Frontend: React, Vite, TypeScript, Tailwind, Supabase JS
- Backend: Spring Boot, Java 21, PDFBox
- Database/Auth: Supabase Postgres + Supabase Auth
- AI: OpenAI API

## Public Setup

This repository is intended to be shareable publicly. Do not commit real secrets.

Each person running the project must provide their own:

- Supabase project URL
- Supabase anon key
- OpenAI API key

## Environment Variables

Create `backend/.env` from `backend/.env.example`.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
OPENAI_API_KEY=your_openai_api_key
VITE_BACKEND_URL=http://localhost:8080
VITE_DEV_FORCE_DIRECT_BACKEND=false
```

Notes:

- The frontend Vite config loads environment variables from the `backend/` directory.
- `OPENAI_API_KEY` is only required for AI features.
- `VITE_BACKEND_URL` is optional in local development; the Vite proxy already forwards `/api` to the backend by default.

## Database Setup

1. Create a new Supabase project.
2. Enable Email/Password authentication in Supabase Auth.
3. Apply the schema from [backend/supabase/schema.sql](/Users/IlhemeMaliki/MyProjects/project18-dev/backend/supabase/schema.sql:1).
4. Copy your project URL and anon key into `backend/.env`.

If you use the Supabase CLI:

```bash
cd backend
supabase link --project-ref <your-project-ref>
supabase db push --file supabase/schema.sql
```

More details are in [backend/supabase/README.md](/Users/IlhemeMaliki/MyProjects/project18-dev/backend/supabase/README.md:1).

## Local Development

1. Start the backend:

```bash
cd backend
./mvnw spring-boot:run
```

2. Start the frontend in another terminal:

```bash
cd frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173`.

## Tests

Frontend:

```bash
cd frontend
npm install
npm test
```

Backend:

```bash
cd backend
./mvnw test
```

## Features

- Notes, folders, and nested folder organisation
- Shared folders for collaboration
- Friend requests and messaging
- PDF parsing
- AI note summaries
- AI flashcard generation
- AI quiz generation
- Study streak tracking

## Project Notes

- Developer diary: [developer-notes/diary.md](/Users/IlhemeMaliki/MyProjects/project18-dev/developer-notes/diary.md:1)
- AI usage notes: [developer-notes/ai-usage.md](/Users/IlhemeMaliki/MyProjects/project18-dev/developer-notes/ai-usage.md:1)

## Publishing Checklist

Before pushing this repository publicly:

- Keep real secrets out of `backend/.env`
- Use only `.env.example` as the committed template
- Remove any private demo accounts or test credentials
- Review Supabase policies before production use
- Confirm your OpenAI billing limits and abuse protections
