# Architecture

ProcureFlow uses a modular monolith. HTTP controllers handle transport concerns, application services enforce business rules, and Prisma isolates PostgreSQL access. This keeps deployment simple while preserving clear module boundaries.

```mermaid
flowchart LR
  Web[React Web] --> API[NestJS REST API]
  API --> Auth[Auth Module]
  API --> Procurement[Procurement Module]
  API --> Inventory[Inventory Module]
  Auth --> DB[(PostgreSQL)]
  Procurement --> DB
  Inventory --> DB
```
