#!/usr/bin/env bash
# Procura segredos prováveis no que seria publicado. Imprime só arquivo:linha,
# nunca o valor encontrado. É uma peneira: use gitleaks/trufflehog para garantia.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ "$(git rev-parse --is-inside-work-tree 2>/dev/null)" != true ]; then
  echo "não é um repositório git" >&2
  exit 1
fi

PAT='(sk-[A-Za-z0-9_-]{20,}|api[_-]?key[[:space:]]*[:=][[:space:]]*["'\'']?[A-Za-z0-9_-]{16,}|BEGIN [A-Z ]*PRIVATE KEY)'
found=0
while IFS= read -r line; do
  echo "$line"
  found=1
done < <(
  git grep --no-color -nE "$PAT" -- . \
    ':(exclude)tests/**' \
    ':(exclude)*.min.js' \
    ':(exclude)desktop/src-tauri/binaries/**' \
    ':(exclude)frontend/node_modules/**' 2>/dev/null || true
)

if [ "$found" = 0 ]; then
  echo "nenhum segredo provável encontrado"
fi
echo "obs: peneira básica; rode gitleaks ou trufflehog antes de publicar"
