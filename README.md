# EduBridge

EduBridge is a Parent–Teacher–Student learning platform with a React/Vite web client, a Spring Boot REST API, and a Kotlin/Jetpack Compose Android client. The web and backend implement five priority workflows: class management, lessons and learning materials, homework and submissions, attendance and grades, and linked-child parent monitoring.

## Roles and core features

- **Teachers:** manage owned classes and rosters; publish lessons and materials; assign homework, review submissions, and provide grades/feedback; record attendance and academic grades.
- **Students:** view enrolled classes and published learning resources, record lesson completion, submit homework, and view their own attendance and grades.
- **Parents:** view only linked children's classes, homework/submissions, learning progress, attendance, and grades.

Public signup creates Teacher accounts only. Teachers provision Student/Parent accounts and create parent-child links. The backend enforces role, ownership, enrollment, and linked-child access.

## Technology stack and repository structure

- Web: React 19, JavaScript/JSX, React Router 7, Vite 8, Vitest, and Oxlint.
- API: Java 17, Spring Boot 4.1.2, Spring Security/JWT, Spring Data JPA, and MySQL.
- Android: Kotlin, Jetpack Compose, Retrofit/OkHttp, and Preferences DataStore.

```text
src/                  React web application, pages, components, API client, utilities, tests
backend/edubridge/     Spring Boot API, profiles, entities, services, repositories, tests
mobile/               Native Android application (documented here; not changed by this cleanup)
README.md              Setup and contributor quick start
EDUBRIDGE_CONTEXT.md   Detailed implementation and API handoff
```

## Local prerequisites

- Java 17
- Node.js compatible with the Vite version in `package.json`
- MySQL on port `3307` (the default local profile uses database `edubridge`)

## Environment configuration

The default `local` profile reads its database settings from `application-local.properties`; provide `DB_PASSWORD` and `JWT_SECRET` in the environment when required by your local configuration. The `demo` and `prod` profiles support `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`. `CORS_ALLOWED_ORIGINS` configures allowed web origins, and `DEMO_PASSWORD` can override the local demo account password. Keep real secrets outside tracked files; `.env` and `.env.*` files are ignored, except `.env.example` and `.env.sample`.

## Run the web app and API

In PowerShell, start the API:

```powershell
Set-Location backend\edubridge
.\mvnw.cmd spring-boot:run
```

The default `local` profile uses the local database settings in `application-local.properties`. Override `DB_PASSWORD` and `JWT_SECRET` in your shell if your local setup needs different values.

In another PowerShell terminal, start the web app from the repository root:

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`. Public registration creates Teacher accounts only. After login, the app sends Teachers to `/`, Students to `/student`, and Parents to `/parent`.

## Presentation accounts

The opt-in `demo` profile creates three accounts in a separate `edubridge_demo` database and links the demo Parent to the demo Student. It is not active during normal startup and is bound to `127.0.0.1`.

```powershell
Set-Location backend\edubridge
$env:SPRING_PROFILES_ACTIVE = "demo"
.\mvnw.cmd spring-boot:run
```

If needed, set `DB_PASSWORD` before starting. The demo profile also accepts `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `JWT_SECRET`, and `DEMO_PASSWORD` overrides. Its local-only default credentials are:

| Role | Email | Password |
|---|---|---|
| Teacher | `teacher.demo@edubridge.local` | `EduBridgeDemo2026!` |
| Student | `student.demo@edubridge.local` | `EduBridgeDemo2026!` |
| Parent | `parent.demo@edubridge.local` | `EduBridgeDemo2026!` |

The seeder is repeatable: it creates missing accounts and the Parent–Student link, but does not reset passwords or overwrite existing account details. If a demo email already belongs to a different role, startup stops instead of changing that account. These credentials and local database defaults are for local presentation only; never activate the `demo` profile in a deployed environment.

Outside the demo profile, a Teacher can create Student or Parent accounts through authenticated `POST /api/users`. A Teacher links a Parent to a student they teach through `POST /api/parent-students`. Parents cannot link accounts themselves; ask the student's Teacher to create the association. Public signup requests for Student or Parent roles are rejected.

## Presentation workflow

1. Start MySQL, the API with the `demo` profile, and the Vite app.
2. Sign in as `teacher.demo@edubridge.local`.
3. Open **My Classes**, create a class, then open its roster.
4. Enroll `student.demo@edubridge.local`. Duplicate enrollment is rejected; remove the enrollment from the roster to test removal.
5. Open **Lessons**, select the class, and publish a lesson with its description, learning objective, and content. Lessons currently support `PUBLISHED`; Draft and unpublish states are not implemented.
6. Open **Learning Materials**, add a title, description, type, and HTTP(S) resource URL to that lesson.
7. Sign out and sign in as `student.demo@edubridge.local`. Open the enrolled class, read the lesson, open the resource, and mark the lesson complete. Completion is stored by the API and remains after refresh.
8. Sign out and sign in as `parent.demo@edubridge.local`. The demo Parent is linked to the demo Student and can see that child’s published lessons, materials, and completion state. Parent-child links are created by a Teacher or the opt-in demo seeder, not by parent self-service.

## Core API routes (Priorities 1–5)

- Authentication: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- Classes: `GET/POST /api/classes`, `GET/PUT/DELETE /api/classes/{id}`
- Enrollment: `GET/POST/PUT/DELETE /api/student-classes`
- Student lookup/provisioning: `GET /api/users?role=STUDENT`, `POST /api/users`
- Parent links: `GET/POST/PUT/DELETE /api/parent-students` (Teachers create links for students they teach)
- Lessons: `GET/POST/PUT/DELETE /api/lessons`
- Materials: `GET/POST/PUT/DELETE /api/learning-materials`
- Completion: `GET/POST/PUT/DELETE /api/lesson-progress`
- Homework and submissions: `GET/POST /api/homework`, `GET/PUT/DELETE /api/homework/{id}`, and `GET/POST/PUT/DELETE /api/homework-submissions`
- Attendance: `GET/POST /api/attendance`, `GET/PUT/DELETE /api/attendance/{id}`
- Grades: `GET/POST /api/grades`, `GET/PUT/DELETE /api/grades/{id}`
- Parent monitoring reuses the parent links, enrollment, homework/submission, lesson/material/progress, attendance, and grade APIs. The parent identity is derived by the backend from the authenticated principal.

## Validation

From the repository root:

```powershell
npm run build
npm test
npm run lint
```

From `backend\edubridge`:

```powershell
.\mvnw.cmd test
```

The backend tests include controller-level HTTP contract and authorization checks. See `EDUBRIDGE_CONTEXT.md` for the latest recorded test results and workflow details.

## Deployment notes

Use `SPRING_PROFILES_ACTIVE=prod` and supply `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (at least 32 characters), and `CORS_ALLOWED_ORIGINS` from a secret manager or deployment environment. The production profile has no fallback database password or JWT secret. Do not deploy the `local` or `demo` profile.

Before deployment, replace Hibernate `ddl-auto=update` with reviewed schema migrations, use TLS for database and browser/API traffic, restrict CORS to the deployed web origin, rotate all credentials, and introduce an organization/school boundary before exposing the teacher student directory to multiple schools. The project currently has no school/tenant model, so teacher student search is global across the database.
