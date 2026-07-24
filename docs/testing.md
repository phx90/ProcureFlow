# Testing

The test suite is organized into three levels:

- Unit tests cover authentication, pagination, stock rules and purchase request workflow rules.
- Integration tests start a NestJS application and verify DTO validation, HTTP contracts and JWT-protected routes.
- The health E2E test verifies the application endpoint through HTTP.

Run each level independently:

```bash
npm run test:unit
npm run test:integration
npm run test:e2e
```

Use `npm test` for the complete suite and `npm run test:coverage` for the coverage report. CI provisions PostgreSQL 16 and runs the complete validation pipeline.
