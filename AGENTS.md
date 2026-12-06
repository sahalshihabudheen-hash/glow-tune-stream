# Project architecture rules

- Keep the current backend active until Firebase data, files, and access rules are reconciled and end-to-end checks pass; this preserves a rollback path and avoids losing user data during migration.
- Song shares use `/api/og` for the social preview and send human visitors to `/song/:id`; the copied share also includes the matching YouTube Music link, while playback and downloads stay on the NYRA page.