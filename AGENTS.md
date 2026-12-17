# Nexus (OpenUltron/OpenJarvis fork) — contexto para agentes

## Identidade
- Nome: **Nexus**, IA pessoal em pt-BR. Persona em `~/.openjarvis/SOUL.md`.
- Base: fork OpenUltron (codeWithNitish01) sobre OpenJarvis (Stanford), Apache-2.0.
  Preserve licenças, NOTICE e créditos; não reescreva história do upstream.

## Runtime
- `~/.openjarvis/`: `config.toml`, `SOUL.md`, `USER.md`, `MEMORY.md`, `skills/`, DBs.
- Memória canônica: DB do OpenUltron (`~/.openjarvis/*.db`).
- Legados arquivados (não apagar sem confirmação): `~/nexus-portable/`, `~/nexus_pessoal.py`, `~/data/`.
- `~/.local/bin/nexus` aponta para `~/OpenUltron/nexus`.

## Comandos
- Backend: `./nexus backend` (API em :8000) · HUD: `./nexus hud` · Orb: `./nexus orb`
- Chat único: `./nexus chat "<pergunta>"` · Status: `./nexus status`
- Skills: `./nexus skills` · Aprovações: `./nexus aprovacoes` / `aprovar <id>` / `negar <id>`
- Frontend typecheck: `cd frontend && npx tsc --noEmit`
- Plano de fases: `NEXUS_PLAN_ADAPTACAO.md`.

## Convenções
- UI em português; respostas sempre em pt-BR.
- Rotas e identificadores internos `/ultron` e pacote `ultron` são preservados de propósito.
- Nunca commitar segredos (`~/.openjarvis/cloud-keys.env` fica fora do repo).
- Antes de ação irreversível (apagar, enviar, comprar, postar): confirmar com o usuário.
- Mudanças pequenas e cirúrgicas; manter o visual atual do HUD.
