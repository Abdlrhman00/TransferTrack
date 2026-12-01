# TransferTrack Engineering Guidelines

## Project Overview
TransferTrack is a secure web application for recording, organizing, monitoring, and reporting on financial transfers to different recipients.

Roles:
- Admin: Full management access.
- Recipient: Read-only access to their own records and related information.

## Core Stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Supabase (PostgreSQL, Auth, Storage)
- Recharts
- React Hook Form
- Zod
- TanStack Table
- Vitest
- Playwright
- Vercel

Do not introduce dependencies without explaining why.

## Engineering Principles
- Prioritize correctness, security, maintainability and simplicity.
- Use strict TypeScript.
- Avoid unnecessary abstractions and overengineering.
- Follow the existing architecture and established patterns.
- Do not implement features outside the approved scope.
- Never fake functionality or use mock data as real application data.
- Do not leave unfinished TODOs for core functionality.
- Do not claim a feature is complete if it is not.

## Security
- Treat financial records and attachments as private.
- Never rely on client-side authorization alone.
- Enforce permissions on the server and database level.
- Use Supabase Row Level Security (RLS).
- Recipients must only access records explicitly associated with their account.
- Admin privileges must be verified server-side.
- Never expose Supabase service-role keys or secrets to the client.
- Never expose private attachments through publicly accessible storage.
- Validate all input on the server.
- Do not weaken security to make a feature easier.

## Database
- Use migrations for schema changes.
- Maintain appropriate constraints, relationships and indexes.
- Protect data integrity.
- Do not make destructive schema changes without explicit approval.
- Keep database documentation synchronized with schema changes.

## UI/UX
- Build responsive interfaces.
- Follow the established design system.
- Prefer consistent, accessible components.
- Include loading, empty, error and success states.
- Forms must have proper validation and clear feedback.
- Avoid unnecessary visual clutter.
- Use consistent terminology.

## Development Workflow
For each feature:

1. Read relevant product, architecture, security and design documents.
2. Understand scope and acceptance criteria.
3. Inspect existing code before changing it.
4. Present a plan before major implementation.
5. Implement incrementally.
6. Run relevant tests.
7. Run linting and TypeScript checks.
8. Review changes for security and unintended side effects.
9. Update documentation and project status.
10. Report completed work, remaining issues and test results.

Do not begin the next feature until the current one is reviewed and verified.

## Git
- Keep main stable.
- Use feature branches for major features.
- Make focused commits.
- Do not reset, overwrite or delete unrelated work.
- Review diffs before committing.
- Never commit secrets.

## AI Agent Rules
- Inspect the repository before making decisions.
- Do not assume documentation matches the actual code.
- Do not skip acceptance criteria.
- Do not silently change architectural decisions.
- Explain significant trade-offs.
- Ask for approval before destructive actions, major architecture changes or security-sensitive decisions.
- Do not claim tests passed unless they were actually executed.
- Do not deploy without explicit approval.

## Project Status
Maintain these documents as the project evolves:
- docs/development/project-state.md
- tasks/backlog.md
- tasks/current-task.md