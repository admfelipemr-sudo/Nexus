# NEXUS — Plano de adaptação (fundamento OpenJarvis/OpenUltron + padrões ECC)

> Status: Fase 0 ✅ (branch `nexus`, commit `0ecbc93`) · Fase 1 ✅ (SOUL/USER/MEMORY pt-BR em
> `~/.openjarvis/` + subcomandos `chat/modelo/memoria/lembrete` no wrapper + `~/.local/bin/nexus`
> repointado, backups `*.bak-pre-nexus-ptbr`) · Fase 3 parcial ✅ (mic Linux, STT/TTS pt-BR) ·
> Fase 4 parcial ✅ (persona NEXUS, skills .md, `skills/aprovacoes/aprovar/negar/persona` no wrapper;
> gates = approvals.db nativo) · Fase 5 ✅ sem importação (memórias legadas vazias; relatório em
> `~/legado-nexus/2026-12-17/RELATORIO_CONSOLIDACAO.md`) · Fase 2 ✅ (CLI PT-BR entregue junto da
> Fase 1); resta polimento de voz (teste com fala real, TTS offline) e UI.
> Bases existentes (NÃO refazer): `~/OpenUltron` (fork codeWithNitish01/OpenUltron sobre
> stanford open-jarvis/OpenJarvis, Apache-2.0), `~/nexus-portable/assistente.py`,
> `~/nexus_pessoal.py`, runtime `~/.openjarvis/`.

## 1. O que já existe (verificado em disco + logs)

- OpenUltron superconjunto: agents/orchestrator, engines (Ollama/multi/cloud/NIM/LiteLLM/
  OpenAI-compat), tools, memória DB, speech (Whisper/Kokoro/etc), scheduler, connectors,
  20+ canais, MCP cliente/servidor, skills c/ scanner, security/guardrails/audit, evals/bench.
- Rebrand Nexus parcial não-commitado: 14 arquivos (desktop, brain, pilot, gui_cmd, frontend).
- Backend já rodou em :8000 (Engine multi, qwen2.5:3b, /health+/v1/models+/v1/approvals → 200).
  Falhas conhecidas: `POST /v1/models/pull` → 501, `GET /ultron` → 404, ears STT quebrados no Linux
  (`pick_mic`, hostapi MME inexistente, ultron_desktop.py:515).
- API já dupla: OpenAI-compat (`/v1/chat/completions` SSE, `/v1/models`) + OpenAPI FastAPI
  (`/openapi.json`, `/docs`) — routes.py / auth_middleware.py.
- Portable: índice local de arquivos, notas/lembretes JSON. Pessoal: failover multi-provider
  (Ollama→9router:4000→OpenRouter→HF→DeepInfra→Groq), PyQt6, persona feminina PT-BR.
- Runtime: SOUL.md inglês genérico, MEMORY.md/USER.md vazios, skills/ vazia,
  cloud-keys.env só nomes comentados (NVIDIA/OPENROUTER); cloud via OmniRoute 127.0.0.1:20128 ou env.
- Ollama no ar c/ só qwen2.5:3b; 9router no ar :4000; Nexus :8000 desligado agora.

## 2. Referências (pesquisa web/GitHub)

| Fonte | Licença | Adotar no Nexus | Ignorar |
|---|---|---|---|
| OpenJarvis (Stanford) | Apache-2.0 | 5 primitives + registry (@register) + EventBus; fallback chain; evals energia/latência/custo | ML pesado (GRPO/spec-search) no início |
| OpenUltron | Apache-2.0 | Voz offline, Voice ID, approval gates, redaction, loopback-only | Pilot mode (Windows-only, risco) no MVP; estética HUD Ultron |
| ECC (affaan-m) | MIT | Skills .md sob demanda; hooks PreToolUse=approval gate, SessionStart=carrega memória, Stop=consolida; instincts c/ confiança revisável; evals pass@k; perfis minimal/standard/strict | ECC inteiro p/ coding (328 skills) — só padrões |
| isair/jarvis | non-commercial custom | referência de comportamento (voz pt-en, MCP) | código (licença) |
| Khoj | AGPL-3.0 | referência second-brain | embutir código |
| AnythingLLM / Jan / Hermes | MIT / ver repos | referência RAG/UX/skills | — |

## 3. Gaps reais (único trabalho novo)

1. Wrapper `nexus` (OpenUltron/nexus + ~/.local/bin/nexus): faltam subcomandos
   `chat <pergunta>`, `modelo <nome>`, `memoria`, `lembrete <texto>` em PT-BR.
2. SOUL/USER/MEMORY vazios/genéricos; persona não configurável; PT-BR parcial (UI + respostas ES/EN no histórico).
3. Ears STT/wakeword quebrados no Linux.
4. Memória canônica indefinida: DB OpenUltron vs JSON portable/pessoal (3 memórias sobrepostas).
5. `POST /v1/models/pull` 501; `skills/` runtime vazia; nexus_core/nexus_frontend vazios (descartar).

## 4. Fases propostas (aguardando aprovação)

- **Fase 0 — Decisões + backup/commit**: commit do rebrand atual em branch `nexus` (nunca commitar
  secrets); decidir memória canônica e destino das 2 bases legadas (arquivar, não apagar).
- **Fase 1 — Identidade PT-BR**: popular SOUL/USER/MEMORY (pt-BR, America/Sao_Paulo, persona configurável),
  travar system prompt PT-BR, traduzir pontos críticos da UI.
- **Fase 2 — CLI PT-BR**: subcomandos chat/modelo/memoria/lembrete no wrapper, reusando API :8000 existente.
- **Fase 3 — Voz Linux**: corrigir pick_mic/ears (PipeWire/Pulse), STT/TTS pt-BR offline, testar wakeword.
- **Fase 4 — Padrões ECC adaptados**: hooks de approval (enviar/apagar/comprar/postar = confirmação),
  skills .md pessoais sob demanda, instincts c/ confiança+revisão, evals de regressão pessoais.
- **Fase 5 — Consolidação**: importar índice/notas do portable p/ memória canônica; failover do pessoal
  já coberto por engine multi/OmniRoute — validar e aposentar duplicatas.

Regras: nunca remover o que funciona; segredos só em env; loopback-only; confirmar antes de enviar/apagar.

## 5. Portas da interface NEXUS (app original isolado em `/legacy/*`)

- [x] **0. NEXUS como única interface** — raiz renderiza a NEXUS; app original fora da navegação.
- [x] **1. Provedores/APIs e parâmetros de geração** — gaveta NEXUS com temperatura/máximo
  de tokens (`_ReplyRequest` valida e repassa) e seção "Provedores de nuvem (API keys)":
  lista status (OpenAI, Anthropic, Google, OpenRouter, DeepSeek, MiniMax, Atlas Cloud),
  salva/remove chaves em `~/.openjarvis/cloud-keys.env` (permissão `600`, só dica dos 4
  últimos caracteres, recarga a quente do CloudEngine sem reiniciar) e libera os modelos
  de nuvem no seletor "Cérebro" (vão direto ao provedor via `/v1/chat/completions`, com
  fallback local). Endpoints: `GET /v1/cloud/keys`, `PUT/DELETE /v1/cloud/keys/{KEY}`.
  Testes: `tests/server/test_cloud_keys.py`, `test_cloud_router.py`. Seção legada de
  chaves fica restrita ao app Tauri (o painel `/legacy` não é mais a interface padrão).
- [x] **2. Histórico e memória** — gaveta NEXUS com memória de fatos (listar/filtrar/esquecer
  com confirmação) e seção "Histórico" para conversas antigas do PC e do celular: lista
  sessões (data, prévia, nº de mensagens), abre uma sessão retomando o contexto no modelo,
  apaga uma sessão e limpa tudo com confirmação em dois cliques. "Nova conversa" cria outro
  token de sessão sem perder as antigas; linhas antigas sem token são agrupadas por janela
  de 30 min. Endpoints: `GET /v1/ultron/history/sessions`,
  `GET/DELETE /v1/ultron/history/sessions/{id}`, `DELETE /v1/ultron/history`; `POST` aceita
  `session` opcional. O chat continua em `ultron_history.jsonl`. Testes:
  `tests/server/test_ultron_history_sessions.py`, `frontend/src/lib/phone.history.test.ts`.
- [x] **3. Agentes, ferramentas e integrações** — painel NEXUS lista agentes
  (pausar/retomar/rodar), cria agente por template, edita instrução, lista/desvincula/vincular
  canais (select de tipos source 'channel' do /v1/tools + botão Vincular via bindAgentChannel)
  e lista ferramentas. MCP: /v1/tools anexa ferramentas MCP (source 'mcp') e o tipo
  ToolInfo do frontend aceita 'mcp' (teste `test_tools_endpoint_includes_mcp_tools`).
- [x] **4. Data sources** — drawer NEXUS lista conectores (/v1/connectors) com status,
  trechos indexados e ações Conectar (OAuth para Google Drive/Calendar/Contacts/Gmail/Tasks
  via startServerOAuth), Sincronizar/Re-sync/Retry Sync e Disconnect.
- [x] **5. Logs e monitoramento** — drawer NEXUS "Diagnóstico" lista as execuções
  recentes (/v1/traces?limit=15) e o log ao vivo do servidor (/v1/logs, polling 4s).

Critério de pronto: a função existe numa tela/controle da NEXUS, testada, e a seção correspondente
sai do legado.
