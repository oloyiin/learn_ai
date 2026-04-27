# Supabase Schema

This folder contains the SQL needed to bootstrap a fresh Supabase project for StudyFlow.

## What a new contributor needs

Anyone forking this repository should create their own Supabase project and use their own keys. Nothing in this folder should require a shared team database.

Required from Supabase:

- Project URL
- Anon key
- Email/password auth enabled

These values go into `backend/.env`, using `backend/.env.example` as the template.

## Files

- `schema.sql`: tables, views, triggers, constraints, and row-level security policies used by the app

## Applying the schema

Using the Supabase CLI:

```bash
cd backend
supabase link --project-ref <your-project-ref>
supabase db push --file supabase/schema.sql
```

Or paste the SQL manually into the Supabase SQL editor.

The script assumes the default Supabase environment:

- `auth.users` is managed by Supabase Auth
- the `pgcrypto`, `citext`, and `moddatetime` extensions are available

## Table overview

| Table | Purpose |
| --- | --- |
| `profiles` | User profile data synced with `auth.users` |
| `folders` | Nested folder tree for study content |
| `notes` | Plain-text notes |
| `flashcard_decks` | Flashcard deck metadata grouped by folder |
| `flashcards` | Question/answer flashcards |
| `folder_shares` | Sharing permissions for collaborative folders |
| `friend_requests` | Friendship workflow state |
| `friend_messages` | Messages exchanged between accepted friends |
| `v_friendships` | Read-only view exposing accepted friendships |

## Security Note

The app relies heavily on Supabase row-level security. Before publishing a production version, review the policies in `schema.sql` carefully and test them with non-owner accounts.
