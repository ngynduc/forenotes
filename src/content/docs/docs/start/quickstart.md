---
title: Production quickstart
description: Install a pinned Forenotes release with Docker Compose and verify the first login.
sidebar:
  order: 1
---

This path is for a new operator installing the published Forenotes image on a Linux host. It uses bundled PostgreSQL and persistent Docker volumes.

## Before you begin

You need Docker, the Compose v2 plugin, `curl`, `openssl`, and an unused host port. A practical starting point is 2 CPU cores, 4 GB RAM, and 20 GB free storage.

For a network-accessible deployment, prepare an HTTPS reverse proxy. The installer defaults to secure session cookies, which need HTTPS (or `localhost`).

## Install a chosen release

```bash
curl -fsSLo install.sh https://raw.githubusercontent.com/ngynduc/forenotes/v0.2.7/install.sh
bash install.sh
```

The script is pinned to 0.2.7: it downloads that tag's Compose file, verifies its checksum, and installs the matching image. The installer creates `forenotes-prod/`, generates secrets, starts PostgreSQL and Forenotes, waits for application health, and prints the first administrator password **once**, then deletes the temporary password file. Copy it.

For a different directory or host port:

```bash
bash install.sh --dir /opt/forenotes --port 8080
```

If you will open the app over plain HTTP, such as `http://<server-ip>:3000`, turn secure cookies off or sign-in will not stick:

```bash
bash install.sh --insecure-cookies
```

## Check the image pins

The installer preserves an existing environment file and app image pin. For a fresh installation, verify the image tag. Docker tags omit the Git tag's `v` prefix:

```dotenv
FORENOTES_IMAGE=ngynduc/forenotes:0.2.7
```

For an existing installation, follow [Upgrade Forenotes](/docs/operations/upgrade/) to update Compose and the image pin together.

## Verify the deployment

Run from your deployment directory (`forenotes-prod/` by default):

```bash
cd forenotes-prod
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs --tail=100 app
curl --fail http://127.0.0.1:3000/api/health
```

Use your configured directory and host port when they differ. Expect `postgres` and `app` to be healthy. `/api/health` returns `503` while the database is unreachable.

## Complete first login

Open the application, sign in as `admin` with the password the installer printed, and set a permanent password when prompted.

Before inviting users:

- put the deployment behind HTTPS;
- set `SECURE_SESSION_COOKIES=true`;
- create a complete [database and app-data backup](/docs/operations/backup-and-restore/);
- restrict PostgreSQL and deployment files to trusted administrators.

AI reports start without provider credentials. Configure [LLM settings](/docs/admin/llm-settings/) before using AI Report Chat. To connect investigation agents, enable the separate [MCP endpoint](/docs/admin/mcp/) and create a scoped token.

For manual setup or external PostgreSQL, continue to [Production installation](/docs/operations/production-install/).
