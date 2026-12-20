# TaskFlow — Full-Stack Project & Task Management

TaskFlow is a modular full-stack CRUD application based on the supplied PRD. It includes project management, task management, advanced query controls, soft delete/restore, dashboard analytics, and a Postman collection.

## 1. Technology

- Node.js `26.15.0` (the NestJS 12 CLI/schematics toolchain requires Node 26+ on the 26.x line)
- Next.js `16.5.1` App Router + React `19.2.0`
- NestJS runtime `12.7.2`; Nest CLI `12.0.15`
- MongoDB Docker image `9.0.9` + Mongoose `9.x`
- TypeScript `6.x`, class-validator, class-transformer, Helmet, Docker Compose

> Version note: `12.0.15` in the original PRD corresponds to `@nestjs/cli`, not the NestJS runtime packages. The runtime packages are pinned to the compatible NestJS 12 line (`12.7.2`).

## 2. Prerequisites

Install Node.js 26.15.0, npm, and Docker Desktop. Open a terminal in the `taskflow` directory.

Check versions:

```bash
node --version
npm --version
docker --version
```

## 3. Environment setup

Create the backend environment file:

**Windows PowerShell**

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

**macOS / Linux**

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

The default backend URI points to the local MongoDB replica set. Keep the `replicaSet=rs0` option: project deletion is wrapped in a MongoDB transaction so the project and its tasks are deleted atomically.

## 4. Start MongoDB

```bash
docker compose up -d mongodb
```

Wait until the container reports `healthy`:

```bash
docker compose ps
```

The Compose health check initializes a single-node replica set named `rs0` on the first startup. MongoDB data is persisted in the `mongo_data` Docker volume. Dashboard due-date windows are calculated using `Asia/Jakarta` calendar days, matching the default local environment.

To inspect logs:

```bash
docker compose logs -f mongodb
```

## 5. Install and run the application

From the repository root:

```bash
npm install
npm run dev
```

- Frontend: <http://localhost:3000>
- Backend API: <http://localhost:4000/api>
- Health check: <http://localhost:4000/api/health>

To run each part separately:

```bash
npm run dev:backend
npm run dev:frontend
```

To create production builds:

```bash
npm run build
```

## 5A. Mongoose 9 TypeScript compatibility

Mongoose 9 renamed the TypeScript filter type from `FilterQuery` to `QueryFilter`. This project uses `QueryFilter<TaskRecord>` in task filtering and explicitly types the dashboard due-date filters so enum comparisons such as `status: { $ne: 'done' }` are checked against `TaskStatus`.

If you are upgrading an existing TaskFlow folder, replace these files from the corrected archive before restarting the dev server:

- `backend/src/tasks/tasks.service.ts`
- `backend/src/analytics/analytics.service.ts`

## 6. Features

### Projects

- Create, list, read, update, archive, and reactivate projects.
- Each project has a name, description, hex color, and status.
- Project list includes task count, completed count, and completion rate.
- Deleting a project permanently deletes all related tasks in the same MongoDB transaction.

### Tasks

- Create, list, read, and update tasks linked to a project.
- Fields: title, description, status, priority, tags, and optional due date.
- Filter by project, status, and priority.
- Search title and description.
- Sort by due date, priority rank, or creation date.
- Server-side pagination (`page`, `limit`, maximum `limit` 100).
- Quick status changes.
- Soft delete, restore, and permanent delete.
- Tasks cannot be added to archived projects.

### Dashboard

- Active and archived project totals.
- Task totals and totals grouped by `todo`, `in_progress`, and `done`.
- Overall completion rate.
- Overdue tasks and upcoming deadlines for today through the next three calendar days (the dashboard lists a limited number but returns accurate total counts).

## 7. REST API

Base URL: `http://localhost:4000/api`

### Projects

| Method | Endpoint | Description |
|---|---|---|
| POST | `/projects` | Create project |
| GET | `/projects?status=active` | List projects and task statistics; status filter is optional |
| GET | `/projects/:id` | Project detail and task statistics |
| PATCH | `/projects/:id` | Update project |
| DELETE | `/projects/:id` | Transactionally delete project and related tasks |

Example create project body:

```json
{
  "name": "Website Revamp",
  "description": "Refresh the public website",
  "color": "#6D5CE8"
}
```

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| POST | `/tasks` | Create task (requires `projectId`) |
| GET | `/tasks` | List with filters, search, sorting, pagination |
| GET | `/tasks/:id` | Task detail with populated project |
| PATCH | `/tasks/:id` | Update task or quick-change status |
| PATCH | `/tasks/:id/restore` | Restore soft-deleted task |
| DELETE | `/tasks/:id` | Soft-delete task |
| DELETE | `/tasks/:id/permanent` | Permanently delete a soft-deleted task |
| GET | `/analytics/summary` | Dashboard summary |

Task query parameters:

```text
?projectId=<ObjectId>&status=todo&priority=high&search=design&sortBy=dueDate&sortOrder=asc&page=1&limit=10&includeDeleted=false
```

Allowed `sortBy`: `dueDate`, `priority`, `createdAt`. Priority ascending order is high → medium → low. Tasks without a due date remain last in due-date sorting. `includeDeleted=true` returns only soft-deleted tasks; the default returns only active tasks.

Example create task body:

```json
{
  "projectId": "<24-character-project-object-id>",
  "title": "Build task table",
  "description": "Implement filters and pagination",
  "status": "todo",
  "priority": "high",
  "tags": ["frontend", "crud"],
  "dueDate": "2026-12-24"
}
```

## 8. Postman

Import `postman/TaskFlow API.postman_collection.json` into Postman. The collection uses `baseUrl = http://localhost:4000/api` and contains Projects, Tasks, Analytics, and Cleanup folders. Run the requests in order: the Create task pre-request script generates a due date three days from the run date, and Cleanup creates a final child task before deleting the project and asserting that exactly one related task was deleted.

Recommended manual test sequence:

1. Create a project and copy its `_id`.
2. Create multiple tasks using that `projectId`.
3. Test project/status/priority filters, search, sorting, and pagination.
4. Send an invalid task title and verify the API returns `400`.
5. Request a malformed or unknown ObjectId and verify the API returns `400` or `404` respectively.
6. Soft-delete a task, list with `includeDeleted=true`, restore it, then soft-delete and permanently delete it.
7. Delete the project and verify related tasks are removed.
8. Read `/analytics/summary` and verify its counts against the task list.

## 9. Important operational notes

- This is a local learning/portfolio project. The PRD does not define authentication or user tenancy, so the API is **not suitable for direct public exposure**. Add authentication, authorization, rate limiting, and ownership checks before deploying it for multiple users or exposing it to the internet.
- CORS is restricted to `FRONTEND_ORIGIN`. Set that variable to your frontend's exact origin.
- The database URI must point to a replica set or MongoDB Atlas deployment that supports transactions.
- Do not commit `.env`, `.env.local`, credentials, or production secrets.
- For a clean database reset, stop the MongoDB container and remove its volume only when you intentionally want to erase all local data:

```bash
docker compose down -v
```

## 10. Project structure

```text
taskflow/
├── backend/
│   ├── src/
│   │   ├── analytics/
│   │   ├── common/
│   │   ├── database/
│   │   ├── health/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── app.module.ts
│   │   └── main.ts
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   └── types/
│   └── package.json
├── postman/
├── docker-compose.yml
├── package.json
└── README.md
```
