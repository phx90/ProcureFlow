# Decisions

## Modular monolith

**Context:** The application needs clear business boundaries without unnecessary operational overhead.  
**Decision:** Use NestJS modules in one deployable API.  
**Alternatives:** Microservices, serverless functions.  
**Consequence:** Easier local execution and transactions; modules can be extracted later.

## Prisma and PostgreSQL

**Context:** Strong typing and explicit migrations are important.  
**Decision:** Use Prisma over PostgreSQL.  
**Alternatives:** TypeORM, Sequelize.  
**Consequence:** Excellent developer experience with some coupling to Prisma query patterns.
