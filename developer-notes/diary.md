# Developer Diary

This document serves as a reflective diary of our development process, chronologically documenting our design decisions, major challenges, and milestones.

---

## Entry 1: Project Inception & Role Assignment
**Date:** October 23rd
**Phase:** Brainstorming

### The Decision Process
We started with a blank slate and a lot of ambition. We brainstormed several ideas, including a "News Sentiment Analyzer" and a "Weather App," but the **AI-Assisted Study App** resonated most with the group.
*   **Why we chose it:** As students, we immediately saw the value in an app that could summarize our lecture notes and generate quizzes. It felt like a tool we would actually use.
*   **Design Decision:** We decided early on to focus on a "Folder-based" structure (Modules -> Notes) rather than a flat list, to mirror how we organize our actual university work.

### Initial Challenges
The biggest challenge was narrowing down the scope. We had ideas for "Focus Mode," "Gamification," and "Social Features." We realized we couldn't do everything at once, so we labeled these as "Nice to Haves" and focused on the core: **Upload -> Process -> Quiz**.

---

## Entry 2: Architecture & The MVP Definition
**Date:** November 3rd
**Phase:** System Design

### Tech Stack Decisions
We had a major discussion about our backend. We considered a traditional SQL setup, but settled on **Supabase** + **React**.
*   **Reasoning:** Supabase offered "Auth out of the box" and a PostgreSQL database that was easy to manage. Given our tight deadline for the MVP (Nov 14th), minimizing boilerplate was crucial.
*   **AI Provider:** We evaluated Gemini, Claude, and OpenAI. We selected **OpenAI** because its API documentation was the most robust, and we wanted to avoid "fighting the API" during development.

### Defining the MVP
We set a hard deadline for November 14th to have a working "Walking Skeleton":
1.  User can log in.
2.  User can create a folder.
3.  User can upload a text note.
4.  User can generate one flashcard.

---

## Entry 3: First Code & CI/CD Setup
**Date:** November 10th
**Phase:** Sprint 1 Execution

### Progress & Wins
We hit a major milestone: **Login works.** Connecting the React frontend to the Supabase backend was smoother than expected thanks to the Supabase JS client.
*   **Infrastructure:** Ilhême set up the CI/CD pipeline early. This was a critical "quality of life" decision. Knowing that our code built and passed basic tests on every commit gave us confidence to move fast.

### Challenges
The "AI Flashcard" generation was trickier than anticipated. We initially tried to prompt the AI to return JSON, but it sometimes returned markdown or conversational text, breaking our parser.
*   **Solution:** We learned to use "System Prompts" to enforce strict JSON output structure.

---

## Entry 4: The MVP Crunch
**Date:** November 13th
**Phase:** Pre-MVP Validation

### The "Walking Skeleton"
Ideally, we wanted a polished UI, but with the deadline tomorrow, we had to be ruthless. We have a working backend for Quizzes, but the Frontend is bare-bones.
*   **Reflection:** We successfully integrated the AI. Seeing the first note get summarized automatically was a "magic moment" for the team. It validated our core value proposition.
*   **Gap Analysis:** We realized our error handling is weak. If the AI times out or the API key fails, the app just spins. We added basic `try/catch` blocks but need a better user feedback loop (Toasts/Alerts).

---

## Entry 5: Feature Expansion (Social & Gamification)
**Date:** November 23rd
**Phase:** Sprint 2 Planning

### Scope Adjustments
Now that the MVP is done, we looked at our "Nice to Haves."
*   **Dropped:** "Local Notifications" - We realized browser-based notifications are flaky and not core to the experience.
*   **Prioritized:** **Streaks** and **Calendar**. These drive user retention.

### The "Sharing" Dilemma
We wanted users to share notes. We debated:
1.  Share individual notes?
2.  Share entire folders?
*   **Decision:** We went with **Folder Sharing**. It simplifies the permissions model (if you have access to the folder, you have access to everything inside it) and encourages collaborative studying for specific modules.

---

## Entry 6: The Security Logic Struggle
**Date:** November 30th
**Phase:** Deep Development

### Major Problem: Row Level Security (RLS)
This was arguably the hardest technical hurdle of the project. Supabase RLS is powerful but complex.
*   **The Bug:** Users could view shared folders, but couldn't *delete* them from their view without deleting the folder for *everyone*.
*   **The Fix:** We had to separate the concept of "Deleting a Folder" (Owner only) vs "Leaving a Shared Folder" (removing the entry from `folder_shares`). This required schema changes and custom SQL policies.

### External Libraries
We decided *not* to build a Calendar from scratch. We adopted `react-big-calendar`.
*   **Lesson Learned:** Don't reinvent the wheel. The library saved us arguably 20+ hours of dev time, allowing us to focus on the custom "Deadline" logic instead.

---

## Entry 7: Performance & Polish
**Date:** December 4th
**Phase:** Code Freeze & Optimization

### Optimization
During testing, we noticed that generating flashcards for long notes took 15+ seconds, sometimes causing timeouts.
*   **Refinement:** We optimized our prompt to be more concise and limited the generation to 8 cards per batch. This significantly improved response times.

### PDF Parsing Strategy
We initially planned to send PDF binaries to the backend. We realized this was inefficient.
*   **Pivot:** We implemented frontend PDF parsing (extracting text in the browser) and sending just the text to our API. This reduced bandwidth usage and simplified our backend endpoints.

---

## Entry 8: Conclusion & Submission
**Date:** December 6th
**Phase:** Final Submission

### Final Status
The app is complete. All critical features (Login, AI Summaries, Flashcards, Quizzes, Calendar, Streaks, Sharing) are operational.
*   **Reflection on Architecture:** Our "Module-First" approach paid off. The app feels organized. The decision to use Supabase allowed us to punch above our weight class, delivering a full-stack social app with a small team.
*   **Closing Thought:** The most satisfying part is the "Streak" counter. It’s a small UI element, but it required connecting the Database, Auth, and Frontend logic perfectly. Seeing it increment feels like a badge of honor for the code working as intended.
