# Business rules

- A purchase request must contain at least one item.
- Only draft requests can be submitted.
- Only the requester can submit their draft.
- Only submitted requests can be approved or rejected.
- Approval decisions require a manager or administrator role.
- Stock cannot become negative.
- Every stock adjustment creates an immutable movement record.
- Procurement and stock changes create audit events.
- Refresh tokens are rotated and can be revoked.
