# NEXUS

Assistente pessoal de IA local, em português brasileiro, construída sobre o
OpenUltron/OpenJarvis (Apache-2.0). A NEXUS é a única interface: orb, conversa,
memória, agentes, fontes de dados e diagnóstico no mesmo lugar.

## Requisitos
- Python 3.11–3.13
- [uv](https://docs.astral.sh/uv/)
- Node 20+ (só para o frontend)
- Um modelo local no [Ollama](https://ollama.com) **ou** um endpoint
  OpenAI-compatible com chave

Nada é obrigatório além do Python: sem Ollama, configure outro provedor em
`~/.openjarvis/config.toml`.

## Instalação
```bash
git clone <repo> Nexus && cd Nexus
./scripts/nexus_setup.sh          # checa deps, cria config, roda uv sync
./nexus backend                  # API em http://127.0.0.1:8000
./nexus hud                      # abre a interface NEXUS
```

Para só conferir o ambiente, sem alterar nada:
```bash
./scripts/nexus_setup.sh --check
```

## Comandos
```bash
./nexus                 # menu
./nexus backend         # sobe a API (:8000)
./nexus hud             # backend + interface
./nexus orb             # orb/desktop
./nexus chat "..."      # pergunta única
./nexus modelo [nome]   # modelo atual ou troca (com backup do config)
./nexus memoria [...]   # memória canônica
./nexus skills          # skills instaladas
./nexus aprovacoes      # fila de aprovação
./nexus persona         # mostra/edita o SOUL.md
./nexus status
```

## Configuração
- `~/.openjarvis/config.toml` — engines, modelo, ferramentas, áudio
  (exemplo em [`config.example.toml`](config.example.toml)).
- `~/.openjarvis/SOUL.md`, `USER.md`, `MEMORY.md` — persona, perfil e memória
  legível. A memória canônica são os bancos `~/.openjarvis/*.db`.
- `~/.openjarvis/skills/` — skills em markdown (`SKILL.md`) ou TOML.
- Chaves de provedores: `~/.openjarvis/cloud-keys.env` (nunca no repositório).
  Também podem ser configuradas em **Configurações > Provedores de nuvem** na
  NEXUS (gravadas com permissão `600`, nunca exibidas por inteiro).

## Privacidade
- Tudo roda local por padrão; a API escuta só em loopback.
- Áudio do microfone não sai do PC no STT local.
- Nada de telemetria é enviado sem opt-in explícito.

## O que nunca vai para o GitHub
`~/.openjarvis/` inteiro (config, `cloud-keys.env`, bancos `*.db`, logs,
locks), `.venv/`, `node_modules/`, builds e arquivos de histórico. Antes de
publicar, rode:
```bash
./scripts/nexus_check_secrets.sh
```
Ele é uma peneira; para garantia de verdade use `gitleaks` ou `trufflehog`.

## Estado do projeto
Fases e portas da interface: [`NEXUS_PLAN_ADAPTACAO.md`](NEXUS_PLAN_ADAPTACAO.md).
Contexto para agentes de código: [`AGENTS.md`](AGENTS.md).

## Licença e créditos
Apache-2.0, mantendo `LICENSE`/`NOTICE` do upstream. Base:
[OpenUltron](https://github.com/codeWithNitish01/OpenUltron) sobre
[OpenJarvis](https://github.com/stanford-crfm/OpenJarvis) (Stanford).
