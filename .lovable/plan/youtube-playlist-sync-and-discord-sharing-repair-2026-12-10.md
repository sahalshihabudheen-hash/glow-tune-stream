# YouTube playlist sync and Discord sharing repair

## What will change
- Add a YouTube playlist picker to each personal NYRA playlist, using the existing Google authorization already used for YouTube exports.
- Remember the selected YouTube playlist per NYRA playlist on this device. When a YouTube track is newly added through either the playlist page or the Add to Playlist dialog, also add it to the linked YouTube playlist and report the result.
- Keep YouTube access tokens in memory only. If Google access expires or the app is reopened, ask the user to reconnect rather than saving a long-lived credential.
- Repair Discord song sharing by sending new links to NYRA’s working Vercel share page, which serves the branded preview and opens the NYRA song page with its player and download controls. Keep the matching YouTube Music link in the copied share text.
- Verify the share HTML and image using Discord’s crawler user agent, and exercise playlist linking/sync with mocked Google responses in the running app.

## Technical details
- Reuse the current YouTube OAuth client ID and `youtube` scope; do not alter NYRA sign-in or Firebase migration.
- Store only the playlist ID mapping in browser storage, scoped to the signed-in NYRA user and playlist.
- Preserve the existing Discord OG routes and change only the share host that currently produces a 404.
