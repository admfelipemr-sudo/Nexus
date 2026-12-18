#!/usr/bin/env bash
# Nexus setup: checks the environment and prepares ~/.openjarvis without
# overwriting an existing config. Never installs packages or uses sudo.
#   ./scripts/nexus_setup.sh          # check + create config + uv sync
#   ./scripts/nexus_setup.sh --check  # only check, change nothing
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONF="${OPENJARVIS_HOME:-$HOME/.openjarvis}"
CHECK=0
[ "${1:-}" = "--check" ] && CHECK=1

need() { command -v "$1" >/dev/null 2>&1; }
missing=0

echo "== Nexus setup =="
for c in python3 uv node npm; do
  if need "$c"; then
    echo "ok:      $c ($("$c" --version 2>/dev/null | head -1))"
  else
    echo "faltando: $c" >&2
    missing=1
  fi
done
if need ollama; then
  echo "ok:      ollama"
else
  echo "aviso:   ollama não encontrado (dá para usar outro provedor OpenAI-compatible)"
fi

if [ "$missing" = 1 ]; then
  echo "instale o que falta e rode de novo" >&2
  exit 1
fi

if [ "$CHECK" = 1 ]; then
  echo "checagem ok — nada foi alterado"
  exit 0
fi

mkdir -p "$CONF"
if [ ! -f "$CONF/config.toml" ]; then
  cp "$ROOT/config.example.toml" "$CONF/config.toml"
  echo "config criada: $CONF/config.toml"
else
  echo "config mantida: $CONF/config.toml"
fi

echo "sincronizando dependências (uv sync)..."
( cd "$ROOT" && uv sync )

echo
echo "pronto. próximos passos:"
echo "  ./nexus backend   # API em :8000"
echo "  ./nexus hud       # interface NEXUS"
