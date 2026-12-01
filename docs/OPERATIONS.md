# Local operations and submission
Architecture: Browser → Next.js → Express → PostgreSQL; Express → FastAPI analytics. Redis is provisioned but not used for jobs.
ER relationships: users and courses join through enrollments; courses own lessons and questions; users and lessons join through progress; attempts, submissions and certificates reference users and courses.

## Backup and restore rehearsal (PowerShell)
`docker compose exec -T db pg_dump -U edu -d edusphere -f /tmp/edu.sql`
`docker compose cp db:/tmp/edu.sql ./edu-backup.sql`
Restore only into a separate rehearsal database: `docker compose exec -T db createdb -U edu edu_restore`, then `docker compose cp ./edu-backup.sql db:/tmp/restore.sql`, then `docker compose exec -T db psql -v ON_ERROR_STOP=1 -U edu -d edu_restore -f /tmp/restore.sql`.
Do not commit backups. Record counts and restore output.

## Incident rehearsal (not an observed production incident)
Run npm run test:cheat inside api. Expected: unauthorized lesson skip and third quiz attempt return 403. Potential root cause if these fail: trusting client progress or non-atomic attempt counts. Current controls: server checks and enrollment row lock. Capture request IDs, actual output, fix and rerun if failure occurs. Do not claim RCA was executed until evidence exists.

## Deployment gate
Do not expose this demo publicly. Disable DEMO_ROLE_SIGNUP, replace demo secrets, implement controlled privileged provisioning, refresh/revocation, HTTPS reverse proxy, private networking, storage and payment sandbox, monitoring and verified backups before release. Cloud account, DNS and deployment evidence are not provided.
