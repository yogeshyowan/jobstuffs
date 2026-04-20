# JobstuffsAI - AI Career Command Center

## Overview

JobstuffsAI is an all-in-one job search management platform that combines resume building, job tracking, application management, recruiter networking, interview prep, and skill gap analysis into a single unified dashboard.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Routing**: wouter (frontend), Express Router (backend)
- **State management**: TanStack React Query

## AI Tools (sidebar)

- **FindJobsAI** (`/ai-search`): Upload resume → AI extracts profile → searches real job listings with match scores; tailor resume + cover letter per job
- **AutoApplyAI** (`/auto-apply`): LazyApply-style automation — enter profile + resume → AI discovers matching jobs → select which ones → AI auto-generates full application packet (cover letter, Q&A prep, highlights) per job → one-click Apply & Track saves to Applications tracker
- **FindCandidatesAI** (`/jobs`): Recruiter-mode candidate search using JSearch API + AI ranking
- **FindSkillGapsAI** (`/skills`): Compare resume against JD; returns match score, missing skills, recommendations; "Get Learning Resources" fetches curated tutorials/courses per missing skill
- **ResumeAdjustAI** (`/resume-adjust`): Upload resume + JD → AI proposes specific before/after changes → user Accept/Reject each → Build Final Resume → download PDF/Word
- **ResumeBuilderAI** (`/resume-builder`): Full structured resume builder with AI-enhanced bullet points and summary generation
- **InterviewFAQAI** (`/interview-faq-ai`): Generates interview Q&A based on resume + job description
- **AI Network Search** (`/contacts`): Find and manage professional contacts

## Standard Features

- **Dashboard** (`/`): Overview with stats cards, application pipeline, upcoming interviews, recent activity feed; 7-slide auto-playing carousel with SVG infographics
- **Application Tracker** (`/applications`): Pipeline view with status management (draft → submitted → review → interview → offered)
- **Resumes** (`/resumes`): Manage multiple resume profiles
- **Auth**: JWT-based (bcryptjs + jsonwebtoken); `TOKEN_KEY = "jobstuffs_token"` in localStorage; `AuthProvider` wraps app
- **Pages**: Login, Signup, Privacy Policy, Terms & Conditions, Service Terms, Blog (8 articles), Contact, Testimonials

## Database Tables

- `resumes` - Resume profiles with skills, experience, education
- `jobs` - Job listings from various sources
- `applications` - Application tracking with status pipeline
- `contacts` - Recruiter/professional contacts
- `interview_preps` - Interview practice questions and answers
- `activities` - Activity feed for recent actions

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/jobpilot run dev` — run frontend dev server

## Architecture

- OpenAPI-first design: `lib/api-spec/openapi.yaml` is the source of truth
- Generated React Query hooks in `lib/api-client-react/`
- Generated Zod validation schemas in `lib/api-zod/`
- DB schema in `lib/db/src/schema/`
- API routes in `artifacts/api-server/src/routes/`
- Frontend pages in `artifacts/jobpilot/src/pages/`

See the `pnpm-workspace` skill for workspace structure details.
