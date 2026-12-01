# Assessment status (not a completion certificate)
1. UI: expanded dashboard, search, assignments, grading, reports; browser verification pending.
2. APIs: existing learning workflows plus submission retrieval, notifications, certificates and admin counts.
3. Data model: existing schema; topics, prerequisites, versions and rubric tables pending.
4. Authorization: existing ownership and enrollment checks; public instructor/admin registration is demo-only and must be replaced before deployment.
5. Python utilities: analytics only; grading utilities pending.
6. Analytics: existing rule-based FastAPI service.
7. Engine: sequential unlock, attempt limit and certificate checks exist; deadlines and re-evaluation pending.
8. Integrations: pending.
9. Docker: existing compose; local rebuild required.
10. Governance: repository setup and branch review pending.
11. CI: workflow added, not executed; deployment and security scanning pending.
12. Tests: existing capstone and Python tests; new workflow tests pending execution.
13. API docs: endpoint guide below; full OpenAPI/Postman pending.
14. Deployment: pending; do not expose demo environment publicly.
15. Incident simulation: existing cheat script provides reproduction cases; formal RCA pending.

## Added API routes (prefix /api/v1)
Bearer token required for all. GET /courses/:id/submission returns own submission or null. POST /courses/:id/submissions accepts {"body":"summary"}. GET /instructor/courses/:id/submissions lists owned course submissions. PATCH /submissions/:id/grade accepts {"grade":80,"feedback":"Good work"}. GET /my/notifications returns graded assignment activity. GET /my/certificates returns own certificates. GET /admin/overview requires admin role.

## Verification
Run docker compose up -d --build, docker compose ps, docker compose exec api npm run test:cheat, docker compose exec ai pytest -q. Use separate synthetic learner and instructor accounts; instructor creates course and learner enrolls, submits, instructor grades, learner checks feedback. Verify learner cannot access admin report or grade submissions. Existing DB volume is preserved; no schema changes in this upgrade.

## Additional upgrade
Standalone Python grading, rubric aggregation and CSV preview implemented with tests; not integrated with the LMS grading workflow. OpenAPI endpoint reference and Postman examples added (not exhaustive schemas). Local DB, Redis and AI ports bound to loopback. Demo role registration configurable, still enabled by default locally. Operations and RCA rehearsal instructions added; not executed. All previously listed unaddressed requirements remain pending.
