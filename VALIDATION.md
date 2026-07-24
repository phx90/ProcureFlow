# Validation

The repository is validated through the root npm scripts and GitHub Actions. The CI job uses Node.js 22 and PostgreSQL 16.

## Required checks

```bash
npm ci
npm run prisma:generate
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

For a local integration check:

```bash
docker compose up -d --build
docker compose run --rm api npx prisma migrate deploy --schema prisma/schema.prisma
docker compose run --rm api npx tsx prisma/seed.ts
docker compose up -d --wait
```

The application health endpoint is `http://localhost:3000/api/v1/health`.
