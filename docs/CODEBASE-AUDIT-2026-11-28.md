# Forenotes Codebase Audit

**Date:** 2026-11-28
**Revision:** `a58d51e`
**Version:** `0.2.6`
**Scope:** UI and visual design, performance, security. Follows up on [CODEBASE-AUDIT-2026-09-07](CODEBASE-AUDIT-2026-09-07.md).

## Executive assessment

The fixes from the September audit still hold: audit-log scoping, session revocation, server-enforced password rotation, password policy, no paired env LLM key, the capped login map, and react-router 7.18.3. SQL is parameterized. No path traversal or XSS sink was found, and every router and MCP tool checks authorization.

The new risks are about availability and scaling, not data disclosure:

- An anonymous client can hold all database pool connections open (H1).
- Several list and graph reads take one pool connection per row or per query.

On the UI side, status and severity colours disagree between screens, most pages have no error state, and the graph, kanban and table views have gaps in keyboard and screen-reader support.

Recommended order: Batch A (security), then Batch B (performance), then Batch C (UI).

## Method and validation limits

- The audit was read-only and changed no source files.
- Three code-reading passes were made: UI, performance and security. Nothing was run against a live instance, and nothing was load-tested. `npm audit` was not run.
- Spot-checked against the code by hand: H1 (a transaction opens before auth on upload routes), the timeline N+1 (B1), and the status-colour mismatch (C1).
- Scale estimates come from reading the code. They were not measured.

## Batch A — Security

### HIGH H1 — An anonymous user can exhaust the database pool with slow uploads

`src/server/app.ts:64-87` opens a request transaction, which holds a pool connection, for every non-GET request. This happens before any authentication check. The image upload routes then read the body with `raw()` (`src/server/routes/incidentRoutes.ts:424`, `src/server/routes/reportRoutes.ts:276`, 10 MB limit), and auth runs only after that.

The pool size is `DB_POOL_MAX`, 20 by default, with a 10 s connection timeout (`src/server/db/pool.ts:6-8`). About 20 anonymous requests with `Content-Type: image/png` that send their bodies slowly will hold every connection. Every other request then fails.

**Fix:**
- Check auth and membership before `raw()`, the way `app.ts:39-53` already does for JSON report bodies.
- Exclude the upload routes from the eager transaction, or open the transaction after the body has been read.
- Lower `server.requestTimeout` and `headersTimeout`.

### MEDIUM M1 — Gaps in the LLM endpoint SSRF guard

These matter when the production host allowlist is off: dev, demo, or `FORENOTES_ALLOW_UNSAFE_LLM_ENDPOINTS`.

- **Hex IPv6 forms:** Node rewrites `[::ffff:10.0.0.1]` to `[::ffff:a00:1]`. `isBlockedIpv6` (`src/server/services/reportService.ts:~2006`) matches only dotted forms, so it misses the hex form, `::ffff:7f00:1` and `::`.
- **Redirects:** `fetch` follows redirects (`src/server/services/llmClient.ts:45`), so a public URL can bounce the request to an internal host.
- **DNS check timing:** DNS is checked when settings are saved or read, not when the request connects, so DNS rebinding works. Lookup errors are let through (`reportService.ts:893-903`).
- **Ollama default:** with no base URL, the default `localhost:11434` is not checked (`llmClient.ts:24`, `reportService.ts:876`).
- **Response leak:** up to 300 characters of the upstream error body are returned to the caller (`llmClient.ts:53-61`). That lets a user with `llm_settings:manage` read internal HTTPS services.

**Fix:**
- Use `redirect: "manual"`.
- Check the IP at connect time through an undici dispatcher `lookup`.
- Handle the hex-mapped IPv6 forms and treat a lookup failure as blocked.
- Run the default URL through the same check.
- Return a generic upstream error.

### MEDIUM M2 — MCP tokens survive a password change or reset

`src/server/services/authService.ts:268-275` and `:292-296` delete sessions but not `mcp_access_tokens`. A token minted from a stolen session keeps working for up to a year.

**Fix:** set `revoked_at = now()` on the user's live tokens in the same transaction.

### MEDIUM M3 — No CSP, unsandboxed preview iframe, external images allowed

- **No CSP:** `src/server/app.ts:124-131` sets no `Content-Security-Policy`.
- **Iframe:** `src/client/src/components/reports/PdfTemplateWorkspace.tsx:684` renders `srcDoc` same-origin with no `sandbox`.
- **External images:** `safeMarkdownUrl` (`src/client/src/components/notes/MarkdownEditor.tsx:184-192`) allows `http(s)://` and `//host` image URLs. Any member can plant a tracking pixel that logs the IPs of analysts who view the page. Template CSS `url()` pointing at external hosts is allowed too (`src/server/services/reportPdfRenderer.ts:575`).

**Fix:**
- Add a CSP: `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'`.
- Add `sandbox=""` to the iframe.
- Reject `//` and external image URLs.

### MEDIUM M4 — Login throttling can lock everyone out, and leaks account state

- **Shared IP key:** without `trust proxy`, every user behind a reverse proxy shares one IP key (`src/server/routes/authRoutes.ts:36,93`). Ten bad logins lock out the whole deployment.
- **Username lockout:** the per-username key lets anyone lock the admin account.
- **Enumeration:** `authService.ts:70-72` reports "disabled" before checking the password. Unknown usernames skip argon2, so response timing reveals which usernames exist.

**Fix:**
- Add a `TRUST_PROXY` env option.
- Use per-username backoff instead of a hard lockout.
- Verify the password before reporting account status.
- Run a dummy argon2 verify for unknown users.

### MEDIUM M5 — The demo stack allows impersonation by anyone on the network

`docker-compose.demo.yml` enables `FORENOTES_ALLOW_HEADER_AUTH=1`, publishes on `0.0.0.0:3000`, and seeds `admin/admin123`. Anyone on the LAN can send `X-User-Id: <admin uuid>`. `Dockerfile.dev` runs as root.

**Fix:** bind to `127.0.0.1:3000` and add a non-root user.

### MEDIUM M6 — Installer defaults

- **Insecure cookies by default:** `install.sh:9` defaults `SECURE_SESSION_COOKIES=false` and writes it out explicitly, which overrides the compose default of `true`.
- **Mutable compose file:** `install.sh:71` downloads the compose file from mutable `main`, but pins the image to `0.2.5` (`install.sh:79`). The current release is 0.2.6.
- **Password file:** `.bootstrap-admin-password` is never deleted.

**Fix:** default to `true`, fetch from the release tag and check a checksum, and delete the password file after first login.

### LOW

- **L1:** `.gitignore` ignores only `data/notes/` and `data/uploads/`. `data/reports/` (155 report directories) could be committed by `git add .`. Ignore all of `data/`.
- **L2:** Report chat needs only `report:read` (`src/server/services/reportChatService.ts:129`), so viewers can spend the deployment's LLM key. Require `report:generate`.
- **L3:** Any user can mint a `read_write` MCP token (`src/server/routes/investigationRoutes.ts:49`). Writes are still gated per case. Require `investigation:write`.
- **L4:** Audit logs and `listReports` are unbounded (see B4, B5).
- **L5:** Uploads trust the declared content type; magic bytes are not checked. This is mitigated by `nosniff` and a fixed `Content-Type`.

### Checked and clean

- **SQL:** interpolated identifiers come from fixed maps.
- **Storage paths:** validated with a UUID regex.
- **Markdown:** no `rehype-raw` and no `dangerouslySetInnerHTML`. markdown-it runs with `html:false` plus sanitize-html.
- **Authorization:** every router uses `getAuthenticatedUser`, and services check membership or permission, including the new chat, image and investigation routes and all MCP tools.
- **MCP tokens:** SHA-256 hashed, 256-bit. The MCP endpoint checks Host and Origin.
- **Sessions:** random and recreated at login, `httpOnly` and `SameSite=Lax`.
- **LLM keys:** AES-256-GCM encrypted, and only a masked form goes to the client.
- **Production image:** runs as a non-root user.

## Batch B — Performance

| # | Where | Problem | Fix |
|---|---|---|---|
| B1 | `src/server/services/timelineEventService.ts:74-104` (also `queryService.ts:21`, `investigationService.ts:477`) | N+1: 2 tag queries per event, each on its own pool connection because GETs skip the transaction. About 10 events fill the pool. | Batch with `= any($2)` and group in a Map, as in `findingService.ts:41` |
| B2 | `src/server/graph/graphBuilder.ts:172-247`, `dashboardService.ts:353` | 18 and 7 parallel queries per request on the pool. Two graph viewers can drain it. | Run them on one `pool.connect()` client, released in `finally` |
| B3 | `src/server/services/auditLogService.ts:58-67` | `select distinct al.*` compares jsonb columns, with no limit and no index | Drop `distinct`, add keyset pagination, add `(case_id\|incident_id, created_at desc)` and `(created_at desc)` indexes |
| B4 | `src/server/services/reportService.ts:487-488` | The list reads and parses every report body file, including the incident snapshot | Select metadata columns only; hydrate the body only in `getReport` |
| B5 | `dashboardService.ts:353,492-496`; client `realtime-cache.ts:71,85,95`, `use-entities.ts:269` | Loads every visible row and counts in JS; every live event refetches it for every client | Use `count(*) group by` and a time window; refetch only on event types that change it |
| B6 | `src/client/src/components/entity-modal/EntityModal.tsx:118,136` | `invalidateQueries()` with no key refetches every query in the app | Scope it to the entity list, `["graph", id]` and `["dashboard"]` |
| B7 | `searchService.ts:57-101,250-310`, `registerMcpTools.ts:316` | `ILIKE '%q%'` on about 25 columns with no trigram index; the snippet is the full description | Add `pg_trgm` GIN indexes (check pg-mem compatibility); use `left(description, 200)` |
| B8 | `investigationService.ts:~140` (e4be760) | `run_id in (select ... where incident_id=$n)` doesn't use the `(case_id, run_id…)` indexes, so it scans across every case | Add `case_id = $1` inside each subquery |
| B9 | `graphBuilder.ts:530-537` | Nested loop over about 700 attack tags per technique, roughly 500k comparisons | Build a `tacticByName` Map once |
| B10 | `src/client/src/components/graph/RelationshipGraph.tsx:76,143,193-232`; `layout.ts:104-112` | A click rebuilds every node and edge; nodes and edges aren't memoized; layout runs twice; `placeNewNodes` is O(n²) | Keep object identity for unchanged nodes, wrap `EntityNode` and `LabeledEdge` in `memo`, reuse the computed layout |
| B11 | `EntityModal.tsx:2` | CodeMirror is imported eagerly into 8 page chunks | `lazy()` + `Suspense` |
| B12 | `notificationService.ts:155-185`, MCP `list_cases`/`list_incidents` (`registerMcpTools.ts:85-94`), `reportChatService.ts:108`, `app.ts:52` | Unbounded notifications; MCP lists slice in JS; chat rebuilds the full context on every message; the client sends the context back on save (50 MB body limit) | Cap notifications at 200 with a cursor, push limit and offset into SQL, cache chat context, build context on the server at save time |

**Deferred (larger changes):** server-side pagination for the findings, task and timeline lists; moving the dashboard aggregates into SQL.

**Already fixed since September:** batched finding tags, the dashboard dataset loaded once per request, lazy-loaded pages, LLM routes skipping the transaction, argon2 only at login, a streamed LLM response, no synchronous fs.

## Batch C — UI and visual design

1. **Status colours disagree between screens.** `src/client/src/components/data-table/DataTable.tsx:26-32` (`getBadgeVariant`) makes `confirmed` and `open` green and `closed` red. `kanban/KanbanColumn.tsx:7-23` and `dashboard/BreakdownBar.tsx:9-20` use the `--color-status-*` tokens, where `confirmed` is red and `open` is blue. `shared/StatusBadge.tsx` has no callers.
   **Fix:** one token-based map in StatusBadge, used everywhere.
2. **Severity colours disagree.** In `KanbanCard.tsx:7-19`, `high` is a red dot but an amber badge, and `low` is a loud green. `BreakdownBar.tsx:13-14` uses the same colour for high and medium. `graph/nodes/EntityNode.tsx:7-12` uses the "connected" border colour for `low`.
   **Fix:** `--color-severity-*` tokens and one `SeverityBadge`.
3. **No error states.** `pages/TimelinePage.tsx:34`, `TasksPage.tsx:24`, `mitre/MitreMatrix.tsx:11`, `RelationshipGraph.tsx` and the dashboard check only `isLoading`, so a failed request looks like an empty page.
   **Fix:** a shared `QueryState` (skeleton / error + Retry / empty) built on `EmptyState`.
4. **No feedback when moving a kanban card.** `TasksPage.tsx:64-66` calls `mutate` with no optimistic update and no error handling.
   **Fix:** move optimistically, roll back on error and show a message.
5. **Messages are not announced.** The banner in `layout/AppShell.tsx:144-155` has no `role="status"`/`aria-live` and no close button.
6. **The graph in dark mode.** `RelationshipGraph.tsx:275-296` doesn't set `colorMode`, so the zoom controls and minimap stay light. The minimap has no `nodeColor`. Needs checking in a browser.
7. **The graph has no legend.** Edge labels show only when selected, at 10px (`edges/LabeledEdge.tsx:47`). Border colour means severity with no key. There's no empty state when filters hide every node.
   **Fix:** a legend panel, dashed derived edges, labels on hover, "No nodes match filters".
8. **The kanban board can't be used from the keyboard.** In `KanbanCard.tsx:56-61` the card is a clickable `<div>` and moves work only with mouse drag. `@dnd-kit` is installed but unused.
   **Fix:** a button-role card plus dnd-kit keyboard support or a "Move to…" menu.
9. **DataTable headers aren't real controls.** In `DataTable.tsx:121-145`, sortable headers are `<th onClick>` with no `aria-sort` and no focus, rows can't be reached by keyboard, the header doesn't stay in place and long cells don't truncate.
   **Fix:** a button inside each `th` with `aria-sort`, a `sticky top-0` header, and truncation with a `title`.
10. **Icon-only controls with no label.** The sidebar toggle at `AppShell.tsx:67-72` has no `aria-label`, and links in the collapsed sidebar (76-97) have no label. Radix Tooltip is already installed.
11. **Three hand-made toggle controls.** `pages/GraphPage.tsx:23-46`, `TasksPage.tsx:81-93` and `DashboardPage.tsx:39` each style raw buttons differently. 26 files use raw `<button>`, most without focus rings.
    **Fix:** a shared `SegmentedControl` (role=tablist), and use `ui/Button`.
12. **The MITRE matrix only shows "has evidence" or not.** `mitre/TechniqueCard.tsx:10-38` gives every technique with evidence the same tint, truncated names have no tooltip and there's no selected state. `MatrixToolbar.tsx` is just a title.
    **Fix:** shade by evidence count, a legend, and filters.
13. **The timeline is a plain table.** `TimelinePage.tsx:110`. Lines 104-105 also pass `events.length` as both the total and the filtered count.
    **Fix (deferred):** a vertical day-grouped timeline view; pass the real counts.
14. **Saved reports.** In `reports/SavedReportsWorkspace.tsx`, Delete has no confirmation (152), rows show the raw incident UUID (126), and `toLocaleDateString` ignores the app timezone (134-138).
15. **Report chat.** In `reports/ReportChatWorkspace.tsx:95-126`, the log has no `aria-live` and the textarea has no label. Replies render as raw `<pre>` instead of markdown.

**Smaller items:**
- About 57 ad-hoc "Loading..." strings; one Spinner/Skeleton would replace them.
- 15 hardcoded `rounded-[Npx]` radii and 42 uses of 10–11px text.
- `ActivityChart.tsx:8` and `BreakdownBar.tsx:28` render nothing when there's no data. ActivityChart also merges three series into one unlabelled bar.
- `NodeInspector.tsx:100` shows severity as a grey badge.
- `EntityModal.tsx:130` uses the native `confirm()`.

**Not reviewed in detail:** SettingsPage, CasesPage, PdfTemplateWorkspace, EntityLinksSection, TimeFilterBar.

## Recommended sequence

1. **H1:** auth before body read, and no eager transaction on uploads.
2. **B1, B2:** stop per-row and per-query pool use. Together with H1, this is what takes the app down with only a few users.
3. **M2, M1, M3, M4:** token revocation, SSRF hardening, CSP, login fixes.
4. **M5, M6, L1–L3:** config defaults and permission checks.
5. **The rest of Batch B:** indexes, report list, client invalidation.
6. **Batch C:** start with C1–C3 (the colour system and error states), then accessibility (C8–C10).

## Test plan for remediation

- `npm run lint`, `npm test`, `npm run build` after each batch.
- New tests:
  - An unauthenticated upload gets 401 before the body is read and opens no transaction.
  - MCP tokens are revoked after a password change or reset.
  - `isBlockedIpv6` blocks the hex-mapped `::ffff:` forms and `::`.
  - The timeline list loads tags in a constant number of queries.
- UI: in the `npm run dev:demo` build, check in light and dark mode that:
  - the status colours agree between the table and the kanban board;
  - the graph legend and minimap look right;
  - kanban cards can be moved with the keyboard;
  - the error state appears when the DB is stopped.
- Before committing: GitNexus `impact` on each edited symbol and `detect_changes --scope all`.
