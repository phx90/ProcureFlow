# ProcureFlow

ProcureFlow is a procurement and inventory management application for organizing purchase requests, approval decisions, supplier records, product stock and operational audit history.

The repository is a Node.js monorepo containing a NestJS REST API and a React web application. PostgreSQL stores transactional data, Prisma manages persistence, and Docker Compose provides a reproducible local environment.

## Features

### Authentication and authorization

- Email and password authentication
- Argon2 password hashing
- Short-lived JWT access tokens
- Refresh-token rotation and revocation
- Automatic session renewal in the web client
- Logout with server-side token revocation
- Protected API endpoints and client routes
- Approval permissions for managers and administrators

### Procurement

- Purchase request creation with multiple products
- Draft, submitted, approved and rejected states
- Submission restricted to the original requester
- Approval and rejection workflow
- Rejection reason recording
- Request details with items, requester, approver and totals
- Search, status filters and pagination
- Audit events for every relevant state transition

### Products and inventory

- Product catalog with SKU, unit, cost and minimum stock
- Inbound and outbound stock movements
- Inventory balance adjustments
- Negative-stock protection
- Immutable movement history with responsible user
- Low-stock indicators calculated from live data

### Suppliers

- Supplier directory
- Tax identifier, contact, email and phone records
- Product associations
- Search and pagination

### Dashboard and auditing

- Live procurement and inventory metrics
- Pending approval count
- Requested amount summary
- Recent purchase requests
- Products requiring inventory attention
- Searchable, paginated audit trail

## Technology

| Area              | Technology                          |
| ----------------- | ----------------------------------- |
| Runtime           | Node.js 22                          |
| API               | NestJS 11, TypeScript               |
| Web               | React 19, React Router 7, Vite      |
| Database          | PostgreSQL 16                       |
| ORM               | Prisma 6                            |
| Authentication    | JWT, Argon2                         |
| Validation        | class-validator, class-transformer  |
| API documentation | Swagger / OpenAPI                   |
| Tests             | Jest, Supertest                     |
| Quality           | ESLint, Prettier, Husky, Commitlint |
| Infrastructure    | Docker, Docker Compose, Nginx       |

## Architecture

ProcureFlow follows a modular monolith architecture. Business capabilities are separated into NestJS modules while remaining in one deployable API.

```mermaid
flowchart LR
  Browser[React application] --> API[NestJS REST API]
  API --> Auth[Authentication]
  API --> Procurement[Purchase requests]
  API --> Inventory[Products and stock]
  API --> Suppliers[Suppliers]
  API --> Audit[Audit trail]
  Auth --> Prisma[Prisma ORM]
  Procurement --> Prisma
  Inventory --> Prisma
  Suppliers --> Prisma
  Audit --> Prisma
  Prisma --> PostgreSQL[(PostgreSQL)]
```

Controllers handle HTTP transport and DTO validation. Services enforce business rules and coordinate transactions. Prisma owns database access, constraints and migrations. The React client communicates exclusively through the REST API.

Additional technical decisions are documented in [`docs/`](docs/).

## Data model

```mermaid
erDiagram
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o{ PURCHASE_REQUEST : requests
  USER ||--o{ PURCHASE_REQUEST : approves
  USER ||--o{ STOCK_MOVEMENT : records
  USER ||--o{ AUDIT_LOG : performs
  PURCHASE_REQUEST ||--|{ PURCHASE_REQUEST_ITEM : contains
  PRODUCT ||--o{ PURCHASE_REQUEST_ITEM : requested
  PRODUCT ||--o{ STOCK_MOVEMENT : receives
  SUPPLIER }o--o{ PRODUCT : supplies
```

## Requirements

For a local installation:

- Node.js 22 or newer
- npm 10 or newer
- PostgreSQL 16

For the containerized installation:

- Docker Desktop or Docker Engine
- Docker Compose v2

## Environment configuration

Copy the example file before starting the application:

```bash
cp .env.example .env
```

On PowerShell:

```powershell
Copy-Item .env.example .env
```

| Variable              | Description                                             |
| --------------------- | ------------------------------------------------------- |
| `NODE_ENV`            | Application environment                                 |
| `PORT`                | API HTTP port                                           |
| `DATABASE_URL`        | PostgreSQL connection string used by local CLI commands |
| `JWT_ACCESS_SECRET`   | Access-token signing secret                             |
| `JWT_REFRESH_SECRET`  | Refresh-token signing secret                            |
| `CORS_ORIGIN`         | Comma-separated list of allowed web origins             |
| `DEMO_ADMIN_PASSWORD` | Password assigned to local seed users                   |
| `VITE_API_URL`        | REST API base URL used by the web application           |

Replace both JWT secrets before using a shared or hosted environment. They should be independent, random values with at least 32 characters.

## Run with Docker

Build and start PostgreSQL, the API and the web application:

```bash
docker compose up -d --build
```

Apply database migrations:

```bash
docker compose run --rm api npx prisma migrate deploy --schema prisma/schema.prisma
```

Populate local development data:

```bash
docker compose run --rm api npx tsx prisma/seed.ts
```

Wait for all services and inspect their status:

```bash
docker compose up -d --wait
docker compose ps
```

Available services:

| Service         | Address                               |
| --------------- | ------------------------------------- |
| Web application | <http://localhost:5173>               |
| REST API        | <http://localhost:3000/api/v1>        |
| Swagger UI      | <http://localhost:3000/docs>          |
| Health endpoint | <http://localhost:3000/api/v1/health> |
| PostgreSQL      | `localhost:5432`                      |

Stop the services without removing database data:

```bash
docker compose down
```

To remove the local database volume as well:

```bash
docker compose down --volumes
```

## Run locally

Install dependencies:

```bash
npm install
```

Generate the Prisma client, apply migrations and seed the database:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

Start the API and web development servers:

```bash
npm run dev
```

The local `DATABASE_URL` must point to a PostgreSQL instance accessible from the host. Docker Compose overrides this value for the API container and uses the internal `postgres` hostname.

## Local accounts

The seed creates three users with the password configured by `DEMO_ADMIN_PASSWORD`. The default value in `.env.example` is `Admin@123`.

| Role          | Email                       |
| ------------- | --------------------------- |
| Administrator | `admin@procureflow.local`   |
| Manager       | `manager@procureflow.local` |
| Requester     | `user@procureflow.local`    |

These accounts are intended only for local development.

## Main workflow

1. Sign in using one of the local accounts.
2. Register products and suppliers as needed.
3. Use stock movements to establish or change inventory balances.
4. Create a purchase request with one or more products.
5. Submit the draft as its requester.
6. Sign in as a manager or administrator to approve or reject it.
7. Review the complete event history in the request details or audit trail.

## API overview

All application endpoints use the `/api/v1` prefix.

| Method  | Endpoint                          | Description                        |
| ------- | --------------------------------- | ---------------------------------- |
| `POST`  | `/auth/login`                     | Authenticate a user                |
| `POST`  | `/auth/refresh`                   | Rotate a refresh token             |
| `POST`  | `/auth/logout`                    | Revoke a refresh token             |
| `GET`   | `/auth/me`                        | Return the authenticated user      |
| `GET`   | `/dashboard`                      | Return live dashboard data         |
| `GET`   | `/products`                       | Search and paginate products       |
| `POST`  | `/products`                       | Create a product                   |
| `PATCH` | `/products/:id/stock`             | Record a stock movement            |
| `GET`   | `/products/:id/movements`         | List product movements             |
| `GET`   | `/suppliers`                      | Search and paginate suppliers      |
| `POST`  | `/suppliers`                      | Create a supplier                  |
| `PATCH` | `/suppliers/:id`                  | Update a supplier                  |
| `GET`   | `/purchase-requests`              | Search and paginate requests       |
| `POST`  | `/purchase-requests`              | Create a draft request             |
| `GET`   | `/purchase-requests/:id`          | Return request details and history |
| `PATCH` | `/purchase-requests/:id/submit`   | Submit a draft                     |
| `PATCH` | `/purchase-requests/:id/decision` | Approve or reject a request        |
| `GET`   | `/audit`                          | Search and paginate audit events   |
| `GET`   | `/health`                         | Return API health status           |

Swagger provides the complete and current contract at <http://localhost:3000/docs>.

### Authentication example

```bash
curl --request POST \
  --url http://localhost:3000/api/v1/auth/login \
  --header "Content-Type: application/json" \
  --data '{
    "email": "admin@procureflow.local",
    "password": "Admin@123"
  }'
```

Protected endpoints expect the access token in the authorization header:

```http
Authorization: Bearer <access-token>
```

## Scripts

| Command                   | Purpose                                           |
| ------------------------- | ------------------------------------------------- |
| `npm run dev`             | Start API and web development servers             |
| `npm run build`           | Build both workspaces                             |
| `npm run lint`            | Run ESLint                                        |
| `npm run lint:fix`        | Apply safe ESLint fixes                           |
| `npm run format`          | Format the repository with Prettier               |
| `npm run format:check`    | Verify formatting                                 |
| `npm run typecheck`       | Type-check API and web                            |
| `npm test`                | Run API tests                                     |
| `npm run test:coverage`   | Generate the Jest coverage report                 |
| `npm run prisma:generate` | Generate Prisma Client                            |
| `npm run prisma:migrate`  | Apply pending database migrations                 |
| `npm run prisma:seed`     | Populate local data                               |
| `npm run docker:up`       | Build and start Docker services                   |
| `npm run docker:down`     | Stop Docker services                              |
| `npm run validate`        | Run formatting, lint, typecheck, tests and builds |

## Code quality

The repository enforces:

- Strict TypeScript configuration
- No explicit `any`
- No floating or misused promises in the API
- Guard clauses instead of `else`
- Function complexity and nesting limits
- Import ordering
- Prettier formatting
- Conventional commits through Commitlint
- Pre-commit checks through Husky and lint-staged

Run the complete validation before opening a pull request:

```bash
npm run validate
```

## Tests

```bash
npm test
npm run test:coverage
```

The suite contains unit tests for authentication and business rules, NestJS integration tests for validation and protected HTTP contracts, and an HTTP-level health test. GitHub Actions runs the validation pipeline with Node.js 22 and a PostgreSQL 16 service.

## Project structure

```text
.
├── apps
│   ├── api
│   │   ├── prisma
│   │   │   ├── migrations
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   ├── src
│   │   │   ├── audit
│   │   │   ├── auth
│   │   │   ├── dashboard
│   │   │   ├── health
│   │   │   ├── products
│   │   │   ├── purchase-requests
│   │   │   └── suppliers
│   │   └── test
│   └── web
│       ├── src
│       └── nginx.conf
├── docs
├── postman
├── docker-compose.yml
└── package.json
```

## Security

- Passwords are stored as Argon2 hashes.
- Access tokens expire after 15 minutes.
- Refresh tokens expire after seven days, rotate on use and can be revoked.
- Protected operations derive user identity from the verified token rather than request bodies.
- Helmet configures secure HTTP headers.
- CORS origins are environment-controlled.
- DTO validation rejects unknown properties.
- Request throttling is enabled.
- Stock and procurement changes are recorded in the audit trail.

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before submitting changes. Pull requests should include:

- A clear problem statement
- Focused implementation changes
- Tests for changed behavior
- Passing `npm run validate`
- Updated documentation when contracts or workflows change

## License

Distributed under the MIT License. See [`LICENSE`](LICENSE).
