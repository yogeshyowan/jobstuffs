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

## Features

- **Dashboard**: Overview with stats cards, application pipeline, upcoming interviews, recent activity feed
- **Job Board**: Search, filter, and manage job listings from multiple sources with match scores
- **Resume Manager**: Create, edit, and manage multiple resumes; mark default; tailor for specific jobs
- **Application Tracker**: Pipeline view of all applications with status management (draft -> submitted -> review -> interview -> offered)
- **Recruiter Network**: Manage contacts with relationship types, LinkedIn links, and last-contacted tracking
- **Interview Prep**: Organize practice questions by type and difficulty; track practiced status
- **Skill Gap Analysis**: Compare resume skills against job requirements with visual scoring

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
