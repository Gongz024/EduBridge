# EduBridge — AI Project Context

**Snapshot:** 2026-12-05. This is a practical handoff for understanding the current repository and pasting project context into an AI assistant. The source code is authoritative; re-check files before making changes. The worktree contains user changes, so do not revert or overwrite unrelated edits.

## Paste-ready project brief

> I am building EduBridge, a full-stack learning platform for Teachers, Students, and Parents. It has a React/Vite web app in `src/`, a Spring Boot REST API in `backend/edubridge/`, and a Kotlin/Jetpack Compose Android app in `mobile/`. The backend exposes REST endpoints, authenticates users with JWT, applies role/ownership checks in services, and stores data with Spring Data JPA in MySQL.
>
> The web app uses React 19, JavaScript/JSX, React Router, and Vite. Implemented priority workflows include Teacher class and roster management, student enrollment, published lessons and learning materials, Student lesson reading/completion, Teacher homework assignment and review, Student homework submissions, Parent monitoring of linked children, and role-scoped Attendance and Grades for Teachers, Students, and Parents. Public signup creates Teacher accounts only; Teachers provision Student/Parent accounts and create parent-child links for students they teach. An opt-in local `demo` Spring profile seeds presentation accounts in the separate `edubridge_demo` database.
>
> Lesson status is a string; the application currently supports `PUBLISHED` only and assigns it before persistence. Draft/unpublish states are not implemented. Learning materials link to lessons and accept HTTP(S) resource URLs; they do not upload files. Lesson completion is stored through the API.
>
> Priorities 1–5 have implementation and automated test coverage. Priority 3 uses the existing Homework and HomeworkSubmission API/entity contracts: Teacher assignments, Student submissions, grading/feedback, and linked-child Parent monitoring. Saving an assignment sets its existing status to `ASSIGNED`; the current backend/client contract does not support a separate Draft state. Priority 4 reuses the Attendance and Grade entity-shaped contracts and enrollment relationships. Priority 5 provides linked-child selection and a selected-child overview using existing APIs. Before further changes, inspect the relevant frontend, controller, service, repository, entity, and tests. Preserve API contracts and user work. Treat backend authorization as the security boundary, not frontend route guards. The app has no school/tenant model, and the Teacher student directory is global. The developer reports that the feature workflows have been manually verified; that report was not independently re-tested in this cleanup.

## Architecture and request flow

```text
React web client ── /api (Vite proxy) ──┐
                                        ├── Spring Boot API ── JPA ── MySQL
Android client ── Retrofit /api/ ───────┘
```

- **Web:** `src/main.jsx` mounts the app; `src/App.jsx` defines routes and role gates. `AuthProvider` restores the session with `GET /api/auth/me`, stores the JWT through the token helper, and logs out on an unauthorized response. `src/api/client.js` adds the bearer token and converts API errors to readable messages. In development, `vite.config.js` proxies `/api` to `http://localhost:8080`.
- **Backend:** `EdubridgeApplication.java` starts Spring Boot. Controllers bind HTTP requests, services validate roles/ownership and business rules, repositories access JPA entities, and `config/SecurityConfig.java` configures stateless JWT security, BCrypt passwords, and CORS. `security/JwtAuthenticationFilter.java` validates the bearer token and supplies the authenticated `User`.
- **Android:** `mobile/app/` is a native Kotlin app. Compose screens call a repository, which uses Retrofit/OkHttp; the session layer stores the JWT with Preferences DataStore. Models mirror API entities. Android source has not been compiled in this environment because no Android SDK is configured.

## Repository structure

- `src/`: React pages, layouts, shared components, API client, auth context, validation helpers, and Vitest tests.
- `backend/edubridge/src/main/java/`: Spring Boot application packages for configuration, controllers, entities, repositories, security, and services.
- `backend/edubridge/src/main/resources/`: default and profile-specific Spring properties.
- `backend/edubridge/src/test/`: backend unit and API/security tests.
- `mobile/`: native Android client; it is documented but was not modified during this cleanup.
- `package.json` / `package-lock.json`: frontend scripts and dependency versions; `backend/edubridge/pom.xml`: Maven build and backend dependencies.

The backend generally accepts/returns entity-shaped JSON. Existing related rows are sent as nested objects containing IDs, e.g. `{"schoolClass":{"id":12}}`. PUT endpoints commonly replace fields, so clients send the current entity plus edits. Frontend API resources are defined in `src/api/index.js`.

## Current product workflows

### Web routes

| Route | Current behavior |
|---|---|
| `/login`, `/signup` | Sign-in and Teacher-only public registration |
| `/` | Teacher dashboard |
| `/classes` | Teacher-owned class list and class creation |
| `/classes/:classId` | Class detail, roster, student search/enrollment/removal |
| `/students` | Students enrolled in the Teacher’s classes |
| `/lessons` | Teacher lesson create/edit/delete and class filtering |
| `/materials` | Teacher learning-material create/edit/delete and filtering |
| `/student` | Signed-in Student’s enrolled classes and academic record history |
| `/student/classes/:classId` | Published lessons, materials, saved completion, homework instructions, and submission/review status |
| `/parent` | Select a linked child to view classes, homework, learning progress, attendance, and grades; no self-service child linking |
| `/homework` | Teacher class assignments, editing/deletion, submission review, grading, and feedback |
| `/attendance` | Teacher class roster, daily attendance entry/edit, and class history |
| `/grades` | Teacher assessment entry/edit and class grade list |
| `/progress`, `/family-missions`, `/announcements`, `/settings` | Other routed pages; outside Priority 5 |

`RoleGate` redirects unauthenticated users to `/login` and sends users with the wrong role to their own role home. The web role routes are a UX layer; the backend must still authorize each API request.

### Priority 1 — Classes and enrollment

- Teachers create, list, open, and manage only their own classes.
- Teachers can search the Student directory and enroll/remove students in their classes. Duplicate enrollment is rejected.
- Students can list and open their enrolled classes but cannot create or remove enrollment records.
- Backend ownership and enrollment checks are in `SchoolClassService` and `StudentClassService`.

### Priority 2 — Lessons and learning materials

- Teachers manage lessons only in classes they own. Lesson creation/update assigns `PUBLISHED`; students and linked Parents can read only published lessons for enrolled classes.
- Students open an enrolled class, read lesson content/objectives, open associated material URLs, and mark lessons complete. Completion is persisted via `/api/lesson-progress`.
- Materials are attached to a lesson, include title/description/type/HTTP(S) URL, and support teacher CRUD. `LearningMaterial.description` is nullable for compatibility.
- Lesson deletion removes attached materials and progress rows. There is no Draft/unpublish workflow.

### Priority 3 — Homework and Activities

- The Teacher `/homework` page lists the Teacher’s classes and assignments; it supports creating, editing, and deleting assignments, and reviewing enrolled students’ submissions with a score and/or feedback.
- `Homework.description` is used for assignment instructions. Required inputs in the web form are class, title, instructions, and due date. Assignment saves publish/assign immediately with the existing status value `ASSIGNED`; a distinct draft state is not supported.
- Homework creation and edits require nonblank title/instructions and a future local `dueDate`; the title is limited to the existing `VARCHAR(255)` column and instructions to 16,000 characters. The web form uses a local `datetime-local` minimum, refreshes it while open, and rechecks the deadline immediately before sending.
- An exact repeated create request for the same class/title/instructions/due date returns the existing assignment instead of inserting a duplicate. The class row is locked during this check/save; the API route, payload, and database relationships are unchanged.
- Students see only `ASSIGNED` homework for classes in which they are enrolled. They submit or update their own ungraded work; the server sets the student identity, submission time, and `SUBMITTED` status. Duplicate submissions are rejected, and a homework-row lock serializes concurrent submission attempts.
- Teachers can grade only submissions for their own classes. The server sets `GRADED`; score is stored in the existing decimal `score` field and feedback in `feedback`. A Student cannot change score/feedback or edit a reviewed submission.
- Parents can view assignments and submission status, score, and feedback only for a linked child who is enrolled in that class. Parent links remain Teacher-managed.
- Existing routes and entity-shaped JSON are reused; no endpoint, JSON field, or relationship was added. Deleting an assignment transactionally removes its submissions. The separate `FamilyLearningMission`/participation workflow remains separate and was not changed; there is no dedicated Activity entity/type in the Homework contract.

### Priority 4 — Attendance and Grades

- The existing endpoints and entity payloads are preserved:
  - `GET/POST /api/attendance`, `GET/PUT/DELETE /api/attendance/{id}`.
  - `GET/POST /api/grades`, `GET/PUT/DELETE /api/grades/{id}`.
  - List routes retain the optional `studentClassId` filter. Attendance requests use `studentClass: {id}`, `attendanceDate`, `attendanceStatus`, and optional `remarks`; grade requests use `studentClass: {id}`, `assessmentName`, `gradeDate`, and optional `score`, `maxScore`, and `remarks`.
- The existing attendance statuses are `PRESENT`, `ABSENT`, `LATE`, and `EXCUSED`. Attendance and grades are attached to a `StudentClass` enrollment; no new database relationship or status was introduced.
- Teachers can view classes they own, select an enrolled roster and date, record/edit attendance, review class attendance history, and create/edit student grades. Grade inputs preserve nullable scores and enforce the existing `DECIMAL(6,2)` range, non-negative scores, positive maximum scores, score ≤ maximum, required assessment/date, and 255-character text limits.
- Students can read only their own attendance and grades. Parents can read academic records only for students linked to their accounts. Teachers can manage records only for enrollments in their own classes; role and ownership enforcement is in the backend services and derives identity from the authenticated user, not request-supplied user IDs.
- The database has no unique constraint for attendance per enrollment/date. The service locks the enrollment row, then checks for an existing record inside a transaction before create; duplicate API requests receive HTTP 409. This avoids schema changes and protects concurrent requests using the service.
- `src/pages/Attendance.jsx` and `src/pages/Grades.jsx` now provide teacher workflows. `AcademicRecordHistory` renders filterable read-only student/parent histories. The API returns role-scoped records without a client-supplied student ID for academic record list reads.

### Parent access

- `ParentStudent` links a Parent account to a Student account. Parents can view only their own links and linked children’s permitted information.
- Parents cannot self-link by email; `POST /api/parent-students/link-child` is not supported. A Teacher can create a Parent–Student link only for a Student enrolled in one of that Teacher’s classes. This is currently an API-level operation, not a web form; the demo seeder creates the demo link.
- The Parent dashboard fetches links through `GET /api/parent-students` without supplying a `parentId`; the backend derives identity from the authenticated JWT principal. A selector contains only linked children and defaults to the first returned child.
- Selecting a child clears the previous child’s records before loading that child’s classes, attendance, grades, homework/submissions, published lessons/materials, and lesson progress. The overview summarizes existing record counts: enrolled classes; attendance counts by recorded status; grade records and scored records; assignments submitted/reviewed; and completed lessons out of published lessons.
- Monitoring reuses `GET /api/student-classes?studentId=...`, `GET /api/attendance?studentClassId=...`, `GET /api/grades?studentClassId=...`, `GET /api/homework?classId=...`, `GET /api/homework-submissions?studentId=...`, `GET /api/lessons?classId=...`, `GET /api/learning-materials?lessonId=...`, and `GET /api/lesson-progress?lessonId=...&studentId=...`. No endpoint, request field, or database relationship was added.
- Backend services continue enforcing linked-child scope using the authenticated parent. Manipulated child IDs are rejected or return no records; parents cannot create/update teacher-managed attendance or grades. Empty children and empty record sets have explicit UI states.
- The developer reports manual browser verification of the implemented workflows. Browser-to-database behavior, including parent switching and empty/error states, was not independently verified during this cleanup.

## Authentication and account provisioning

- Public `POST /api/auth/signup` is restricted on the server to Teacher accounts. The client also sends Teacher role, but the service is authoritative.
- An authenticated Teacher can provision Student or Parent accounts through `POST /api/users`.
- Login returns `{ token, user }`; `GET /api/auth/me` restores the user for a valid token. Passwords are BCrypt-hashed.
- Logout removes the local token. The web app stores its JWT in `localStorage`; Android uses DataStore.
- There is no ADMIN role.

## Main API routes

All routes are under `/api`; authenticated routes require a bearer JWT unless noted.

| Area | Routes |
|---|---|
| Auth | `POST /auth/signup`, `POST /auth/login` (public); `GET /auth/me` |
| Users | `POST /users` (Teacher provisions Student/Parent); `GET /users?role=STUDENT` (Teacher-only directory); `GET/PUT/DELETE /users/{id}` |
| Classes | `GET/POST /classes`; `GET/PUT/DELETE /classes/{id}` |
| Enrollment | `GET/POST /student-classes`; `GET/PUT/DELETE /student-classes/{id}` |
| Parent links | `GET/POST /parent-students`; `GET/PUT/DELETE /parent-students/{id}`; create is Teacher-only |
| Lessons | `GET/POST /lessons`; `GET/PUT/DELETE /lessons/{id}` |
| Materials | `GET/POST /learning-materials`; `GET/PUT/DELETE /learning-materials/{id}` |
| Completion | `GET/POST /lesson-progress`; `GET/PUT/DELETE /lesson-progress/{id}` |
| Homework | `GET/POST /homework`; `GET/PUT/DELETE /homework/{id}` |
| Homework submissions | `GET/POST /homework-submissions`; `GET/PUT/DELETE /homework-submissions/{id}` |
| Attendance | `GET/POST /attendance`; `GET/PUT/DELETE /attendance/{id}` |
| Grades | `GET/POST /grades`; `GET/PUT/DELETE /grades/{id}` |

List routes use query filters such as `classId`, `studentId`, `teacherId`, `lessonId`, or `homeworkId`; authorization is enforced in the relevant services. Homework request fields continue to use `schoolClass`, `title`, `description`, `dueDate`, and `status`; submission requests use `homework`, `student`, `submissionContent`, `submittedAt`, `status`, `score`, and `feedback`. Students' `student` identity and submission status/timestamp are derived by the backend rather than trusted from request JSON.

## Data model in brief

There are 18 JPA entity classes and 3 enums: `Role`, `AttendanceStatus`, and `DeliveryMethod`. Core relationships:

- `User` has role `TEACHER`, `STUDENT`, or `PARENT`.
- `SchoolClass` belongs to a Teacher; `StudentClass` joins a Student to a class (enrollment).
- `ParentStudent` joins a Parent to a Student.
- `Lesson` belongs to a class; `LearningMaterial` and `LessonProgress` refer to a lesson.
- `Homework` belongs to a class; `HomeworkSubmission` joins homework and student.
- `Attendance` and `Grade` refer to an enrollment.
- `FamilyLearningMission` belongs to a class; `MissionParticipation` refers to a parent/student link.
- `PointTransaction` joins a user to optional mission-earned points; `UserBadge` joins users and badges.
- `Notification` belongs to a user and may refer to an announcement, homework, or mission.

JPA currently uses `spring.jpa.hibernate.ddl-auto=update`; no schema migration framework is configured. The `fileUrl` field is an external resource URL, not file storage.

## Run locally and use the demo

Prerequisites: Java 17, Node.js compatible with the locked Vite version, and MySQL on port `3307`.

**Default local API** (uses database `edubridge`):

```powershell
Set-Location backend\edubridge
.\mvnw.cmd spring-boot:run
```

**Demo API** (separate database `edubridge_demo`; set the name explicitly to prevent an inherited environment override):

```powershell
Set-Location backend\edubridge
$env:SPRING_PROFILES_ACTIVE = "demo"
$env:DB_NAME = "edubridge_demo"
.\mvnw.cmd spring-boot:run
```

Run the web client in a second PowerShell terminal from the repository root:

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`. The demo API binds to `127.0.0.1`. Demo login accounts are local-only:

| Role | Email | Password |
|---|---|---|
| Teacher | `teacher.demo@edubridge.local` | `EduBridgeDemo2026!` |
| Student | `student.demo@edubridge.local` | `EduBridgeDemo2026!` |
| Parent | `parent.demo@edubridge.local` | `EduBridgeDemo2026!` |

`application.properties` defaults to the `local` profile. `application-local.properties` targets `edubridge`; `application-demo.properties` defaults to `edubridge_demo` and enables `DemoAccountSeeder` only for profile `demo`. The seeder is idempotent: it creates missing accounts and the Parent–Student link, preserves same-role existing accounts/passwords, and aborts if a demo email has the wrong role. `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, and `DEMO_PASSWORD` can override demo defaults.

The `prod` profile in `application-prod.properties` requires DB, JWT, and CORS environment variables with no fallback credentials. Never activate `local` or `demo` in production and never paste real production secrets into an AI prompt.

## Dependencies and validation snapshot

- Web manifest ranges: React/React DOM `^19.2.8`, React Router DOM `^7.18.4`, Vite `^8.3.0`, Oxlint `^1.81.0`, Vitest `^5.1.2`. The lockfile resolves React Router `7.18.7` and Vite `8.4.1` after compatible security updates.
- Backend: Java 17, Spring Boot `4.1.2`, Spring Security, Spring Data JPA, MySQL Connector/J, JJWT `0.12.6`.
- Homework status is a string, not an enum. Existing Android code writes `ASSIGNED` for active homework, `SUBMITTED` for student work, and `GRADED` for teacher-reviewed work. The web/backend workflow follows those existing values; no separate Draft, Unpublish, or Activity type is introduced.

To rerun frontend checks from the repository root:

```powershell
npm run build
npm test
npm run lint
```

To run backend tests:

```powershell
Set-Location backend\edubridge
.\mvnw.cmd test
```

- Automated validation run during cleanup on 2026-12-05: `npm run build` passed; `npm test` passed (5 files, 22 tests); `npm run lint` exited successfully with the existing Date purity warning in `src/pages/Dashboard.jsx`; and `.\mvnw.cmd test` passed (37 tests, no failures or errors). `AcademicRecordsApiTest` covers academic-record access, parent create/update restrictions, linked-child progress, unauthenticated monitoring requests, and empty results for a parent without linked children. Existing tests continue covering parent links, enrollments, and homework/submission authorization.
- Manual testing: the developer reports that the feature workflows have been manually verified. That report was not independently confirmed during this cleanup.
- Not independently verified during cleanup: a complete browser-to-database flow and the historical dependency vulnerability scans. Earlier notes recorded `npm audit` with zero vulnerabilities and no known Maven runtime CVEs; those scans were not rerun here.
- Android build has not been verified because no Android SDK path is configured (`ANDROID_HOME`, `ANDROID_SDK_ROOT`, or `mobile/local.properties`).

## Known gaps and deployment cautions

- The Teacher Student directory (`GET /api/users?role=STUDENT`) is global. There is no school/tenant model to scope accounts across organizations.
- Parent links are teacher-managed, but there is no independent guardian-identity verification process; deployment policy must define how Teachers verify guardians.
- Homework, HomeworkSubmission, Attendance, and Grade endpoints enforce their implemented role, class ownership, enrollment, and Parent-child rules. Missions, notifications, and other related records have not received a comprehensive authorization audit; do not assume all CRUD controllers have the same protections.
- Replace `ddl-auto=update` with reviewed migrations before production. Use TLS, restrict CORS to deployed origins, and supply strong secrets through a secret manager/environment.
- There is no separate Activity entity or API contract in the reviewed Homework workflow. The `/homework` page uses existing Homework assignments; the separate Family Missions workflow was not expanded.
- There is no Draft status or unpublish workflow for Homework. Saving in the web page immediately assigns the work using `ASSIGNED`.
- The local homework-create conflict observed on 2026-12-04 was caused by the API process still running the pre-fix `HomeworkService`: that version saved the request without assigning `status`, while `homework.status` is `NOT NULL`. The request omitted `status`, and the generic integrity-exception handler surfaced the database failure as HTTP 409. The current service assigns `ASSIGNED`; restart the backend after source changes so the running JVM loads it. The local `homework` table has a primary key and class foreign key, but no unique constraint on assignment titles.
- Submission content is text/link only; no file upload is supported by the existing entity/API.
- No Priority 6 work has been started.
- The working tree is not clean. Preserve existing edits, including the pre-existing `vite.config.js` whitespace change and user files such as `EduBridge-source.zip`; do not reset or checkout the repository.

## File guide

| Concern | Start here |
|---|---|
| Web routes and auth | `src/App.jsx`, `src/context/AuthProvider.jsx`, `src/api/client.js`, `src/api/token.js`, `src/utils/user.js` |
| Web Teacher/Student/Parent screens | `src/pages/Classes.jsx`, `ClassDetail.jsx`, `Students.jsx`, `Lessons.jsx`, `LearningMaterials.jsx`, `Homework.jsx`, `StudentHome.jsx`, `StudentClass.jsx`, `ParentHome.jsx` |
| Shared web API, URL handling, and Parent monitoring | `src/api/index.js`, `src/utils/resourceUrl.js`, `src/utils/parentMonitoring.js` |
| Backend authentication/config | `backend/edubridge/src/main/java/com/it342g02/edubridge/edubridge/config/SecurityConfig.java`, `service/AuthService.java`, `service/UserService.java`, `security/JwtService.java`, `security/JwtAuthenticationFilter.java` |
| Backend priority rules | `service/SchoolClassService.java`, `StudentClassService.java`, `LessonService.java`, `LearningMaterialService.java`, `LessonProgressService.java`, `ParentStudentService.java`, `HomeworkService.java`, `HomeworkSubmissionService.java` |
| Backend HTTP contracts | Matching `controller/`, `repository/`, and `entity/` packages under `backend/edubridge/src/main/java/com/it342g02/edubridge/edubridge/` |
| Demo accounts/config | `config/DemoAccountSeeder.java`, `backend/edubridge/src/main/resources/application*.properties` |
| Backend tests | `backend/edubridge/src/test/java/com/it342g02/edubridge/edubridge/controller/PriorityWorkflowApiTest.java`, `AcademicRecordsApiTest.java`, and related service/controller tests |
| Android API/data/UI | `mobile/app/src/main/java/com/it342g02/edubridge/mobile/data/`, `ui/navigation/AppNavigation.kt`, `ui/teacher/`, `ui/student/`, `ui/parent/` |
| Run instructions and API summary | `README.md` |
