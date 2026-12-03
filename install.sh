#!/usr/bin/env bash

set -Eeuo pipefail

readonly FORENOTES_VERSION="0.2.7"
# Must match docker-compose.prod.yml at the release tag (checked by scripts/install.test.ts); update on every release.
readonly COMPOSE_SHA256="409c02315f3d35e249e45b4a84f1f014b677dd0759e7ba42e83958ee9cdf8844"
# Fetch the compose file from the release tag that matches the pinned image, not mutable main.
readonly RAW_BASE_URL="${FORENOTES_RAW_BASE_URL:-https://raw.githubusercontent.com/ngynduc/forenotes/v$FORENOTES_VERSION}"
readonly DEFAULT_INSTALL_DIR="${FORENOTES_INSTALL_DIR:-$PWD/forenotes-prod}"
INSTALL_DIR="$DEFAULT_INSTALL_DIR"
HOST_PORT="${FORENOTES_HOST_PORT:-3000}"
SECURE_SESSION_COOKIES="${SECURE_SESSION_COOKIES:-true}"
SECURE_COOKIES_FLAG=false

usage() {
  cat <<'EOF'
Forenotes installer

Usage:
  install.sh [--dir PATH] [--port PORT] [--insecure-cookies]

Environment overrides:
  FORENOTES_INSTALL_DIR   Installation directory
  FORENOTES_HOST_PORT     Host port (default: 3000)
  SECURE_SESSION_COOKIES  Defaults to true; set false only for plain-HTTP local installs
  FORENOTES_IMAGE        Published application image override for new installs
EOF
}

die() {
  echo "Error: $*" >&2
  exit 1
}

while (($# > 0)); do
  case "$1" in
    --dir)
      (($# >= 2)) || die "--dir requires a path"
      INSTALL_DIR="$2"
      shift 2
      ;;
    --port)
      (($# >= 2)) || die "--port requires a number"
      HOST_PORT="$2"
      shift 2
      ;;
    --secure-cookies)
      SECURE_SESSION_COOKIES=true
      SECURE_COOKIES_FLAG=true
      shift
      ;;
    --insecure-cookies)
      SECURE_SESSION_COOKIES=false
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      die "unknown option: $1"
      ;;
  esac
done

command -v curl >/dev/null 2>&1 || die "curl is required"
command -v openssl >/dev/null 2>&1 || die "openssl is required"
command -v docker >/dev/null 2>&1 || die "Docker is required: https://docs.docker.com/engine/install/"
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is required"

[[ "$HOST_PORT" =~ ^[0-9]+$ ]] || die "port must be a number"
((HOST_PORT >= 1 && HOST_PORT <= 65535)) || die "port must be between 1 and 65535"

mkdir -p "$INSTALL_DIR"
COMPOSE_FILE="$INSTALL_DIR/docker-compose.prod.yml"
ENV_FILE="$INSTALL_DIR/.env.production"
PASSWORD_FILE="$INSTALL_DIR/.bootstrap-admin-password"

echo "Installing Forenotes into $INSTALL_DIR"
curl --fail --silent --show-error --location "$RAW_BASE_URL/docker-compose.prod.yml" --output "$COMPOSE_FILE"
if [[ -z "${FORENOTES_RAW_BASE_URL:-}" ]]; then
  command -v sha256sum >/dev/null 2>&1 || die "sha256sum is required to verify the compose file"
  [[ "$(sha256sum "$COMPOSE_FILE" | cut -d' ' -f1)" == "$COMPOSE_SHA256" ]] || die "docker-compose.prod.yml checksum mismatch; refusing to use it"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  db_password="$(openssl rand -hex 24)"
  admin_password="$(openssl rand -hex 16)"
  llm_secret="$(openssl rand -hex 32)"

  umask 077
  cat >"$ENV_FILE" <<EOF
NODE_ENV=production
FORENOTES_IMAGE=${FORENOTES_IMAGE:-ngynduc/forenotes:$FORENOTES_VERSION}

APP_HOST=0.0.0.0
APP_PORT=3000
FORENOTES_HOST_PORT=$HOST_PORT

POSTGRES_USER=forenotes
POSTGRES_PASSWORD=$db_password
POSTGRES_DB=forenotes
DATABASE_URL=postgres://forenotes:$db_password@postgres:5432/forenotes

FORENOTES_BOOTSTRAP_ADMIN_USERNAME=admin
FORENOTES_BOOTSTRAP_ADMIN_EMAIL=admin@example.com
FORENOTES_BOOTSTRAP_ADMIN_DISPLAY_NAME=Forenotes Admin
FORENOTES_BOOTSTRAP_ADMIN_PASSWORD=$admin_password
FORENOTES_BOOTSTRAP_ADMIN_TEMPORARY=true

FORENOTES_LLM_SECRET_KEY=$llm_secret
SECURE_SESSION_COOKIES=$SECURE_SESSION_COOKIES

LLM_PROVIDER=
LLM_MODEL=
LLM_API_KEY=
LLM_API_ENDPOINT=
FORENOTES_LLM_ALLOWED_HOSTS=
LLM_SYSTEM_PROMPT=
LLM_CUSTOM_HEADERS_JSON={}
EOF
  printf '%s\n' "$admin_password" >"$PASSWORD_FILE"
  chmod 600 "$ENV_FILE" "$PASSWORD_FILE"
else
  echo "Keeping existing $ENV_FILE"
  current_image="$(sed -n 's/^FORENOTES_IMAGE=//p' "$ENV_FILE" | tail -n1)"
  if [[ "$current_image" != "ngynduc/forenotes:$FORENOTES_VERSION" ]]; then
    echo "Note: this install stays on ${current_image:-the Compose default image}. To upgrade, back up, then set"
    echo "FORENOTES_IMAGE=ngynduc/forenotes:$FORENOTES_VERSION in $ENV_FILE and rerun."
  fi
  if [[ "$SECURE_COOKIES_FLAG" == "true" ]]; then
    if grep -q '^SECURE_SESSION_COOKIES=' "$ENV_FILE"; then
      sed -i 's/^SECURE_SESSION_COOKIES=.*/SECURE_SESSION_COOKIES=true/' "$ENV_FILE"
    else
      printf '\nSECURE_SESSION_COOKIES=true\n' >>"$ENV_FILE"
    fi
    echo "Enabled SECURE_SESSION_COOKIES in existing $ENV_FILE"
  fi
fi

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d

url="http://127.0.0.1:$HOST_PORT"
echo "Waiting for Forenotes at $url ..."
for _ in {1..60}; do
  if curl --fail --silent "$url/api/health" >/dev/null; then
    echo
    echo "Forenotes is ready: $url"
    echo "AI reports are built in. Configure a provider, model, and API key in user settings to enable them."
    echo "Username: admin"
    if [[ -f "$PASSWORD_FILE" ]]; then
      echo "Password: $(<"$PASSWORD_FILE")"
      echo "Shown once: this temporary password file is now deleted. Change the password at first login."
      rm -f "$PASSWORD_FILE"
    else
      echo "The existing admin credentials were preserved."
    fi
    if [[ "$SECURE_SESSION_COOKIES" != true ]]; then
      echo "Warning: HTTP session cookies are enabled for this local install. Put it behind HTTPS and rerun without --insecure-cookies."
    fi
    exit 0
  fi
  sleep 2
done

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps
die "Forenotes did not become healthy. Check logs with: docker compose --env-file $ENV_FILE -f $COMPOSE_FILE logs app"
