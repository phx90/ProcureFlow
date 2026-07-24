# Security

Passwords use Argon2. Access tokens expire after 15 minutes and refresh tokens after seven days. Refresh tokens are tracked by a unique identifier and rotated on use. Helmet, strict DTO validation, configurable CORS, rate limiting and environment-only secrets are configured.
