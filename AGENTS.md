# School Dashboard

React and Express app over Canvas Task Sync, with agent workflows run by Codex or Claude.
`README.md` covers the architecture, configuration and deployment.

Keep this file short: no file lists or change notes.

## Rules

- The Canvas token stays in the server's `.env`. It never reaches the browser, an agent, the laptop
  worker, logs or saved output.
- Agent runs are read-only. They see one temporary workspace and the short-lived `school_dashboard`
  MCP tools, and nothing else: no shell, direct Canvas requests, browser tools or other MCP servers.
- Only the user submits work to Canvas, through the confirmation in the UI. Never submit to a real
  course as a test. Read-only Canvas checks are fine.
- The server answers only loopback and Tailscale. Don't expose the dashboard or worker endpoint
  further.
- Don't copy `~/.codex`, `~/.claude` or agent sessions between machines.
- Task Sync owns task discovery, identity, completion and Chrome capture. Don't rebuild them here.
  The dashboard may ask Task Sync to read one linked resource it already knows, not browse, and must
  not save what was captured.
- An answer key uses only a completed problem extraction for the same assignment.
- Class directions are separate for each agent feature. A new feature gets its own field.

## Changes that span files or repos

- `/api/v1/tasks` and the browser-resource endpoint belong to Canvas-Task-Sync. Change both repos
  together.
- `src/components/ui.tsx` and `src/styles.css` share a design system with Task Sync's
  `web/src/components/ui.tsx` and `web/src/styles.css`. Keep them in step.
- Codex behavior belongs in `runCodexTurn` and Claude behavior in `runClaudeTurn`, so server and
  laptop runs match.
- The server and laptop worker are updated separately. Raise `WORKER_PROTOCOL_VERSION` for an
  incompatible message change.

## Commands

```
npm run dev      # http://127.0.0.1:5174
npm test
npm run build    # also type-checks
npm run lint
```

PDF work needs Poppler (`pdfinfo`, `pdftotext`, `pdftoppm`). The app needs a running Task Sync.

## Deployment

The live dashboard is `http://latitude7370:8892` (Tailscale), the systemd user service
`school-dashboard` in `~/projects/School-Dashboard`. From the laptop, `scripts/deploy-server.ps1`
ships an update:

- It uploads the working tree, including uncommitted and untracked files, so check `git status`
  first. It doesn't remove files you deleted.
- It restarts the service, which fails any agent run in progress.
- `-MigrateData -Force` replaces the server's run history. Use it only when asked.

After a change to worker code, also update the laptop: `npm install`, then
`scripts/install-windows-worker.ps1`.
