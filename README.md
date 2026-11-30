# Boardly

Boardly is a full-stack work management application built with the Next.js App Router. It includes session-based authentication and PostgreSQL-backed board management APIs; lists and cards will be added in subsequent feature work.

## Requirements

- Node.js 22.12 or newer on the 22.x line
- npm 10 or newer
- PostgreSQL available for database migrations and future database-backed features

## Install

```bash
npm ci
```

Copy the environment template and set `DATABASE_URL` to your PostgreSQL connection string:

```bash
cp .env.example .env
```

The template points to a local database named `boardly`. Update the username, password, host, port, and database name to match your PostgreSQL setup. `.env` is ignored by Git; never commit real credentials.

## Database setup

Prisma uses the schema at `prisma/schema.prisma` and stores migration history under `prisma/migrations/`. Board data is persisted in PostgreSQL, with the board model and foreign-key migration at `prisma/migrations/20261105132000_board_management/`. Prisma Client generation is configured for installation and builds:

```bash
npm run db:generate
```

For future schema changes, create a development migration with:

```bash
npm run db:migrate -- --name <migration_name>
```

For an already-generated migration history, apply migrations in deployment environments with:

```bash
npm run db:deploy
```

## Run the application

```bash
npm run dev
```

Open <http://localhost:3000> to see the Boardly design-system showcase. The home route does not connect to PostgreSQL until a future feature uses the Prisma client.

## Design system

Shared tokens and reusable components are the default for all new Boardly interfaces. The design tokens live in `src/app/globals.css`; visual components are exported from `src/components/boardly-ui.tsx`, and interactive patterns are exported from `src/components/boardly-interactions.tsx`.

```tsx
import { Badge, Button, PageHeader, TextInput } from '@/components/boardly-ui';
import { DropdownMenu, Tabs, useToasts } from '@/components/boardly-interactions';

export function ProjectSettings() {
  const { notify } = useToasts();

  return (
    <main>
      <PageHeader title="Project settings" description="Make this space your own." />
      <TextInput label="Project name" name="projectName" required />
      <Button onClick={() => notify('success', 'Settings saved.')}>Save changes</Button>
      <Badge tone="purple">Shared workspace</Badge>
    </main>
  );
}
```

Wrap pages that use `useToasts` in `ToastProvider` (the root page demonstrates this). Use `Button` variants instead of styling ad-hoc actions, and use field components with visible labels and inline validation rather than raw inputs. For new colors, spacing, radii, shadows, and motion, add or reuse a role-based CSS variable in `globals.css`; do not put one-off values in feature styles. `DesignSystemShowcase` is the living catalog of button, form, menu, dialog, tooltip, toast, tabs, avatar, badge, skeleton, empty/error, and layout patterns. Extend these shared components when a pattern should be consistent across features.

## Checks and production build

```bash
npm run format
npm run lint
npm run type-check
npm run build
```

## Board API contract

All board endpoints require an authenticated Boardly session cookie. Responses use the shared envelope:

```json
{ "success": true, "data": {} }
```

Failures return `{ "success": false, "error": { "code": "...", "message": "..." } }`. A board is visible only to its owner; requests for a board owned by another user return the same `404 BOARD_NOT_FOUND` response as a missing board.

### Board fields

- `id`: server-generated identifier.
- `name`: required, trimmed string of 1–100 characters.
- `description`: nullable string of at most 500 characters.
- `background`: opaque string of at most 2,048 characters; defaults to an empty string.
- `ownerId`: assigned from the authenticated session and never accepted from request data.
- `createdAt`, `updatedAt`: server-managed timestamps.

### `GET /api/v1/boards`

Returns only the authenticated user's boards, ordered newest first. Results are cursor-paginated with a default page size of 50 and a maximum of 100.

Query parameters: optional `limit` (integer from 1 to 100) and `cursor` (an ID from the user's own boards returned by the previous page). An invalid or foreign cursor returns `400 INVALID_CURSOR`.

Success (`200`) returns `data.boards` and `data.nextCursor`:

```json
{
  "success": true,
  "data": {
    "boards": [
      {
        "id": "...",
        "name": "Website Development",
        "description": null,
        "background": "",
        "ownerId": "...",
        "createdAt": "...",
        "updatedAt": "..."
      }
    ],
    "nextCursor": null
  }
}
```

### `POST /api/v1/boards`

Creates a board owned by the authenticated user. `name` is required; `description` and `background` are optional.

```json
{ "name": "Website Development", "description": "Track launch work", "background": "" }
```

Success (`201`) returns `data.board`.

### `GET /api/v1/boards/{boardId}`

Returns `data.board` for an owned board (`200`). Missing or foreign boards return `404 BOARD_NOT_FOUND`.

### `PATCH /api/v1/boards/{boardId}`

Updates one or more of `name`, `description`, and `background`. Empty updates and invalid fields return `400 VALIDATION_ERROR`. Success (`200`) returns the updated `data.board`.

### `DELETE /api/v1/boards/{boardId}`

Permanently deletes the owned board and returns `data: { "boardId": "...", "deleted": true }` (`200`). Missing or foreign boards return `404 BOARD_NOT_FOUND`. Associated lists and cards must be deleted by cascading foreign keys when those models are introduced; deleting a user also cascades to their boards.

### Common errors

- `401 UNAUTHENTICATED`: session missing or expired.
- `400 INVALID_JSON`: request body is not valid JSON.
- `400 VALIDATION_ERROR`: a body or query parameter is invalid.
- `400 INVALID_CURSOR`: cursor does not belong to the authenticated user or does not exist.
- `404 BOARD_NOT_FOUND`: board is missing or not owned by the authenticated user.
- `500 INTERNAL_SERVER_ERROR`: unexpected server-side failure.
