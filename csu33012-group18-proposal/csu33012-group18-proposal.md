# Project Proposal

StudyFlow: AI Study Planner

## Group Members

* Sophie Bell
* Finnegan Clancy
* Ilheme Maliki
* Stephen McMahon 
* Danila Romanenko
* Samuel Walsh

## Main Idea
StudyFlow is an AI-assisted study planner that helps students learn faster and stay organized. Students can upload notes (PDF or text) and the app generates concise summaries, flashcards, and practice quizzes from their content. Materials are organized into modules and folders, with progress tracking and study streaks to encourage consistency. A built-in calendar and focus mode make it easier to plan sessions and avoid distractions. Optional social and paid tiers unlock collaboration and advanced AI features later.

## User Stories
1. As a student, I want to log in with my username and password to save my study materials and data securely.

2. As a student, I want to upload my notes (PDFs or texts) to the app so that I can organize them and store them digitally.

3. As a student, I want to use artificial intelligence to generate flashcards which will help me to remember key concepts and definitions.

4. As a student, I want to create summaries of texts so that I can prioritize the important information and review the main points.

5. As a student, I want to create different folders to organize my modules/courses and keep my resources in order.

6. As a student, I want to edit my notes so that I can update them with any new insights and refine them over time.

7. As a student, I want to use the calendar feature to schedule my classes and study sessions to maximise productivity.

8. As a student, I want to enter a focus mode to minimise distractions and retain more information.

9. As a student, I want to connect with friends to feel a sense of community and motivate each other.

10. As a student, I want to take mock tests to prepare for my real exams and gauge my knowledge gap.

## Navigation Structure
High-level app flow with main screens and relationships.

### App Entry
Login/sign up page: Users can log in with a username and password or sign up for a new account.

### Main Dashboard
- Upload notes
- Create flashcards
- Complete mock tests
- Summarise texts
- View calendar
- Enter focus mode
- Connect with friends

They will also see their modules organised into different folders. There will also be a navigation bar for easy access.

<img src="csu33012-group18-proposal-navigation.png" alt="Navigation Structure" width="800">


## Backends

### Database
- Type: PostgreSQL (Supabase)
- Purpose: Users, modules, notes (uploaded text/PDF, parsed text), summaries, flashcard decks and cards, mock tests and questions, calendar events and focus sessions, friendships, sharing permissions, study streaks, deck practice history, and an AI job queue with statuses (PENDING/RUNNING/DONE/FAILED + error metadata).

### External Services/APIs

| Service / API | Purpose | Integration Notes |
|---|---|---|
| Supabase Auth | Email/password auth and session management | RLS-backed access; JWT sessions; client and service-role keys |
| Supabase Storage | Secure uploads for PDF/TXT notes | Private buckets per user; signed URLs for controlled access |
| Text Extraction | Parse PDFs/DOCX/TXT to plain text | Apache Tika service or Node parsers; invoked by background worker |
| OpenAI API | Generate summaries, flashcards, and quiz questions | Called via `aiService`; returns structured JSON payloads |
| Resend | Verification, password reset, and reminder emails | Test domain in dev; verified sender domain in prod |
| Stripe (later) | Payments for premium AI credits/features | Checkout + webhooks to grant credits; idempotent handlers |
| Google Calendar API (optional) | Sync study sessions and tests | OAuth 2.0 consent screen; added in a later milestone |

### AI Framework(s)

| Framework / Service | Purpose | Integration Pattern |
|---|---|---|
| Provider-agnostic `aiService` | Unified wrapper over LLM providers | Validates and returns structured JSON; easy provider swap |
| Lightweight orchestration | Prompts, retries, fallbacks | Implemented as utilities; LangChainJS optional, not required |
| Embeddings service | Deduplicate flashcards; semantic search | OpenAI or Sentence Transformers; stored via Supabase pgvector |
| Mock AI (test/CI) | Deterministic responses for tests | Enabled via env flag during automated test runs |

### Design Principles
* Provider-agnostic integrations so we can switch AI providers and email/payment vendors with minimal code changes.
* Asynchronous AI pipeline: long-running tasks are queued in `ai_jobs`, processed by a worker, and retried on failure with capped backoff.
* Clear error handling: each AI job captures status, error type, and last attempt timestamp for observability and support.
* Privacy and security: strip personal data from prompts; private buckets for files; Row Level Security (RLS) on all tables.
* Testability: mock AI profile and seed data enable deterministic end-to-end tests in CI.
  