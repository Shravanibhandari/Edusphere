# EduSphere (starter, ports 6100-6102)

## Run (Docker Desktop chahiye)
1. `docker compose up --build`
2. Web http://localhost:6100 | API http://localhost:6101/health | Analytics http://localhost:6102/docs
Ports: web 6100, api 6101, ai 6102, postgres 5434, redis 6381.
Admin: sign up with ADMIN_EMAIL from .env. Instructor: choose "Instructor" at sign up.

## Capstone proof (cheating attempts must all fail)
Fresh DB: `docker compose down -v && docker compose up --build`, then
`cd api && npm install && npm run test:cheat`.
Python tests: `cd ai-service && pip install -r requirements.txt && pytest`.

## Design decisions
- Lock state is computed on the server; locked lesson content is never sent to the browser.
- `/lessons/:id/complete` re-checks enrollment and the previous lesson on every call.
- Quiz answers stay in the DB. Grading is server-side; client only sends chosen options.
- Attempt limit (2): enrollment row `FOR UPDATE` inside a transaction serialises parallel attempts.
- Certificate: needs all lessons done AND a passed attempt; PRIMARY KEY(user,course) prevents duplicates.
- Only the course owner can add content, read submissions and grade. FastAPI owns no data (Express sends it stats).

## NOT done yet (honest limitations)
Prerequisites between courses, deadlines, assessment versioning, rubric scoring, assessor/author role flows, assignment UI,
video/file/email/payment integrations, notifications, Redis/BullMQ, refresh tokens, Jest/Playwright suites,
OpenAPI/Postman, GitHub Actions, HTTPS deploy, backups, monitoring, incident RCA.

## Upgrade
New dashboard metrics, course search, assignment workspace, instructor grading, admin overview, grade activity and certificate history. See docs/STATUS.md for remaining requirements and verification. CI workflow is provided but not yet run. Never deploy with demo credentials or public role registration.

## Additional local upgrade
FastAPI `/docs` includes grading, rubric and CSV preview utilities (standalone, not connected to authoritative grading). Import `docs/postman.json` and consult `docs/openapi.json` for endpoint examples. `docs/OPERATIONS.md` contains backup rehearsal, incident and deployment gates. Demo role signup remains enabled by default in local Compose for compatibility; do not deploy it publicly.
