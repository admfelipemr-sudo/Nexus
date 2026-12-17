# 🧠 Roadmap — NEXUS (Sua AI Pessoal / OpenJarvis)

Objetivo: tornar o OpenJarvis a AI pessoal mais completa possível, sempre buscando melhorar com novas ferramentas, comandos e funcionalidades.

## Situação atual
- Comando `nexus` disponível em `~/.local/bin/nexus` (está no PATH)
- Backend roda em `http://127.0.0.1:8000` (porta padrão)
- `nexus-on` liga o backend rapidamente
- Modelo configurado: `qwen2.5:3b` via Ollama (fallback para NIM/cloud)
- Config em `~/.openjarvis/config.toml`
- Memória: `~/.openjarvis/` (agents.db, knowledge.db, memory, etc.)

## Áreas de melhoria (prioridade)

### 1. Comandos de terminal / CLI
- [ ] `/nexus ajuda` — menu interativo em português
- [ ] `/nexus status` — ver se backend está online
- [ ] `/nexus hud` — abrir interface gráfica (HUD)
- [ ] `/nexus chat <pergunta>` — pergunta direta via terminal
- [ ] `/nexus modelo <nome>` — trocar modelo de IA
- [ ] `/nexus memória` — ver fatos salvos da AI
- [ ] `/nexus lembrete <texto>` — criar lembrete pessoal

### 2. Ferramentas (Tools) para a AI
- [ ] Leitura e resumo de arquivos (PDF, TXT, MD)
- [ ] Busca em arquivos locais (Documentos, Downloads)
- [ ] Execução de comandos do sistema (com confirmação)
- [ ] Criação e edição de notas/arquivos
- [ ] Agendamento de tarefas e lembretes
- [ ] Controle de apps (abrir navegador, VS Code, etc.)
- [ ] Busca na web (quando houver internet)
- [ ] Integração com Ollama local (modelos offline)

### 3. Memória e personalização
- [ ] Memória persistente de preferências do usuário
- [ ] Perfil do usuário (nome, idioma, fuso horário)
- [ ] Lembre-se de decisões anteriores de projetos
- [ ] Personalidade ajustável (sarcástica, direta, formal, etc.)

### 4. Interface (HUD / Desktop)
- [ ] Janela de app (HUD) via `nexus hud`
- [ ] Modo Orb/Desktop
- [ ] Notificações da área de trabalho
- [ ] Voz (TTS) opcional

### 5. Português Brasileiro
- [ ] 100% da interface em PT-BR
- [ ] Respostas da IA em PT-BR
- [ ] Comandos em português

## Como contribuir com melhorias
Sempre que quiser adicionar algo novo:
1. Abra o `assistente.py` (portátil) ou `src/ultron/` (OpenJarvis PC)
2. Adicione a função/comando em português
3. Teste com `nexus`
4. Atualize este ROADMAP marcando como concluído

## Regras de ouro
- Nunca remover funcionalidades que já funcionam
- Tudo em português brasileiro
- Priorizar desempenho, simplicidade e segurança
- A IA deve pensar junto com o usuário, não apenas responder
- Sempre buscar tornar mais completo
