# Группированный перечень настроек Zed
# Grouped Zed Settings Checklist

> Чистый JSON: [settings.json](./settings.json)

Ниже — конфигурация, разложенная по темам. В каждой группе: **RU / EN** заголовок, **ссылки**, **параметры** и **исследовательский челлендж**.

---

## 1. Типографика и визуальный стиль
### Typography & Visual Theme

**Ссылки / Links:**
- [Configuring Zed](https://zed.dev/docs/configuring-zed)
- [Themes](https://zed.dev/docs/themes)
- [Icon Themes](https://zed.dev/docs/icon-themes)

| Параметр | Значение |
|---|---|
| `buffer_font_family` | Victor Mono |
| `buffer_font_size` | 9.0 |
| `buffer_font_weight` | 100.0 |
| `ui_font_family` | BentonSansCond |
| `ui_font_size` | 13.0 |
| `ui_font_weight` | 100.0 |
| `agent_buffer_font_size` | 8.0 |
| `agent_ui_font_size` | 14.0 |
| `theme.mode` | dark |
| `theme.dark` | Bearded Theme Oceanic Reversed |
| `theme.light` | Claude Warm Light |
| `icon_theme` | Min Icons |

**Челлендж / Research challenge:**  
Провести A/B-тест читаемости: Victor Mono weight 100 vs 200 при размерах 8–10 pt на 4K и 1080p. Зафиксировать, снижает ли `minimum_contrast: 80` (терминал) усталость глаз за 2+ часа. **Экономический вопрос:** оправдывает ли кастомный UI-шрифт (BentonSansCond) прирост скорости навигации vs стандартный Inter/SF?

---

## 2. Редактор и форматирование кода
### Editor & Code Formatting

**Ссылки / Links:**
- [Configuring Zed — Editor](https://zed.dev/docs/configuring-zed#editor-settings)
- [Prettier extension](https://zed.dev/extensions/prettier)

| Параметр | Значение |
|---|---|
| `prettier.allowed` | true |
| `auto_signature_help` | true |
| `show_signature_help_after_edits` | true |
| `sticky_scroll.enabled` | true |

**Челлендж:**  
Измерить, сколько раз в день срабатывает signature help и не мешает ли он flow. Проверить, что Prettier не конфликтует с project-level `.prettierrc`. **Экономика времени:** sticky scroll — реально экономит прокрутку в файлах >500 строк или это косметика?

---

## 3. Вкладки, навигация и предпросмотр
### Tabs, Navigation & Preview

**Ссылки / Links:**
- [Configuring Zed — Tabs](https://zed.dev/docs/configuring-zed)
- [File Finder](https://zed.dev/docs/configuring-zed#file-finder)

| Параметр | Значение |
|---|---|
| `tab_bar.show_pinned_tabs_in_separate_row` | true |
| `tabs.file_icons` | true |
| `tabs.git_status` | true |
| `preview_tabs.enable_preview_from_file_finder` | true |
| `preview_tabs.enable_preview_multibuffer_from_code_navigation` | true |
| `file_finder.include_ignored` | all |
| `use_system_window_tabs` | true |

**Челлендж:**  
Неделю работать с pinned tabs в отдельной строке и без — сравнить количество «потерянных» вкладок. Проверить, не открывает ли `include_ignored: all` лишний шум в monorepo. **Экономика:** preview tabs снижают clutter, но не теряете ли контекст при быстром Cmd+P?

---

## 4. Панели и раскладка интерфейса
### Panels & UI Layout

**Ссылки / Links:**
- [Configuring Zed — Panels](https://zed.dev/docs/configuring-zed)
- [Agent Panel](https://zed.dev/docs/ai/agent-panel)

| Параметр | Значение |
|---|---|
| `project_panel.dock` | right |
| `outline_panel.dock` | right |
| `collaboration_panel.dock` | right |
| `git_panel.dock` | right |
| `agent.dock` | left |
| `title_bar.show_branch_status_icon` | true |
| `title_bar.show_menus` | true |
| `status_bar.line_endings_button` | true |
| `status_bar.show_active_file` | true |

**Челлендж:**  
Замерить ширину правой колонки (4 панели справа + agent слева): не съедает ли это >30% экрана на 14" ноутбуке. **Экономика экрана:** стоит ли outline_panel постоянно открытым или достаточно LSP symbols по запросу?

---

## 5. Терминал
### Terminal

**Ссылки / Links:**
- [Configuring Zed — Terminal](https://zed.dev/docs/configuring-zed#terminal-settings)

| Параметр | Значение |
|---|---|
| `terminal.font_family` | Victor Mono |
| `terminal.font_size` | 9.0 |
| `terminal.font_weight` | 200.0 |
| `terminal.minimum_contrast` | 80.0 |
| `terminal.copy_on_select` | true |
| `terminal.toolbar.breadcrumbs` | true |

**Челлендж:**  
Сравнить terminal font weight 200 vs buffer weight 100 — намеренное различие или стоит унифицировать. Проверить `copy_on_select` на remote SSH (нет ли конфликта с tmux mouse mode). **Экономика:** один шрифт на buffer + terminal = меньше cognitive load?

---

## 6. Git и контроль версий
### Git & Version Control

**Ссылки / Links:**
- [Configuring Zed — Git](https://zed.dev/docs/configuring-zed#git)
- [Inline blame](https://zed.dev/docs/configuring-zed)

| Параметр | Значение |
|---|---|
| `git.inline_blame.show_commit_summary` | true |
| `tabs.git_status` | true |
| `title_bar.show_branch_status_icon` | true |

**Челлендж:**  
Аудит: inline blame с summary не перегружает ли diff view в hot files. На всех SSH-проектах проверить, корректно ли отображается branch status. **Экономика:** сколько секунд в день экономит inline blame vs `git log -1`?

---

## 7. Поиск
### Search

**Ссылки / Links:**
- [Configuring Zed — Search](https://zed.dev/docs/configuring-zed#search)

| Параметр | Значение |
|---|---|
| `search.regex` | true |
| `search.case_sensitive` | true |
| `search.whole_word` | true |
| `search.center_on_match` | true |
| `search.include_ignored` | true |
| `use_smartcase_search` | true |

**Челлендж:**  
`case_sensitive: true` + `use_smartcase_search: true` — проверить фактическое поведение (smartcase может override). Прогнать типичные regex-поиски по `/home/dev/*` через SSH. **Экономика:** include_ignored в search vs file_finder — единая политика или разные сценарии?

---

## 8. SSH и удалённая разработка
### SSH & Remote Development

**Ссылки / Links:**
- [Remote Development](https://zed.dev/docs/remote-development)
- [SSH Connections](https://zed.dev/docs/remote-development#ssh-connection-options)

| Хост | Проекты |
|---|---|
| `bit` | `/home/dev`, `constructor`, `craft`, `obsidian`, `stats`, `website` |
| `eu-swiss` | `multica-fork/turbo.json` |
| `eu-helsinki` | `apps/deer-flow` |
| `us-sanfrancisco` | `/root/./` (user: root) |
| `us-losangeles` | `/home/marklindgreen/./` |

**Исправлено в [settings.json](./settings.json):** удалены 3 дублирующихся записи `host: "bit"` с `projects: []`.

**Челлендж:**  
Проверить latency до eu-swiss / eu-helsinki / us-* и выбрать primary dev host. Аудит безопасности: `root@us-sanfrancisco`. **Экономика инфраструктуры:** сколько стоят 5 регионов vs консолидация на `bit`? ROI отдельного eu-helsinki только под deer-flow?

---

## 9. AI-агент: модели и профили
### AI Agent — Models & Profiles

**Ссылки / Links:**
- [Agent Settings](https://zed.dev/docs/ai/agent-settings)
- [LLM Providers](https://zed.dev/docs/ai/llm-providers)
- [Inline Assistant](https://zed.dev/docs/ai/inline-assistant)

| Параметр | Значение |
|---|---|
| `agent.default_profile` | ask |
| `agent.default_model` | gpt-5.5 (openai-subscribed, effort: medium, thinking: true) |
| `agent.inline_assistant_model` | grok-code-fast-1 (x_ai, thinking: false) |
| `agent.favorite_models[0]` | grok-4.3 (x_ai) |
| `agent.favorite_models[1]` | gpt-5.5 (openai-subscribed, effort: medium) |
| `agent.dock` | left |

**Челлендж:**  
Построить матрицу **стоимость × качество × latency** для grok-code-fast-1 (inline) vs gpt-5.5 (agent) vs grok-4.3. 10 одинаковых задач на каждой модели — сравнить tokens и время. **Экономика AI:** default_profile `ask` — сознательное ограничение расходов? При effort: medium + thinking: true посчитать месячный budget при 4h/day agent usage.

---

## 10. Внешние агенты (ACP / Registry)
### External Agent Servers

**Ссылки / Links:**
- [External Agents](https://zed.dev/docs/ai/external-agents)
- [Agent Client Protocol (ACP)](https://agentclientprotocol.com/)

| Тип | Агенты |
|---|---|
| `custom` | `your_agent` → `path_to_executable` |
| `registry` | codebuddy-code, crow-cli, deepagents, grok-build, qwen-code, qoder, junie, glm-acp-agent, agoragentic-acp, pi-acp, **opencode** (mode: AID Global Orchestrator), kimi, github-copilot-cli, gemini, factory-droid, codex-acp, claude-acp, amp-acp |

**Челлендж:**  
Инвентаризация: какие из 18 registry-агентов реально использовались за последний месяц. Заменить `path_to_executable` на реальный путь или удалить заглушку. **Экономика:** 18 агентов × подписки — какой минимальный набор покрывает 95% задач? opencode «AID Global Orchestrator» — benchmark vs claude-acp + codex-acp.

---

## 11. Context Servers (MCP)
### MCP Context Servers

**Ссылки / Links:**
- [Model Context Protocol in Zed](https://zed.dev/docs/ai/mcp)
- [Tavily MCP](https://docs.tavily.com/documentation/mcp)
- [Firecrawl MCP](https://docs.firecrawl.dev/mcp-server)
- [Brave Search MCP](https://github.com/brave/brave-search-mcp-server)

| Сервер | Статус |
|---|---|
| `serena-context-server` | enabled, local |
| `github-activity-summarizer` | enabled, local |
| `mcp-server-tavily` | enabled, local |
| `mcp-server-firecrawl` | enabled, local |
| `mcp-server-brave-search` | enabled, local |

**Челлендж:**  
Для каждого MCP: API cost per 1000 calls, cold-start latency, overlap (tavily vs brave vs firecrawl — не дублируют ли web search?). Проверить `python_executable: null` у serena — корректно ли резолвится Python. **Экономика:** один search MCP вместо трёх — potential savings?

---

## 12. Производительность и телеметрия
### Performance & Instrumentation

**Ссылки / Links:**
- [Performance](https://zed.dev/docs/development/debugging-zed)

| Параметр | Значение |
|---|---|
| `instrumentation.performance_profiler.enabled` | true |

**Челлендж:**  
Включить profiler на неделю, собрать top-5 slow actions (file open, LSP, agent response, SSH reconnect). **Экономика времени:** если agent panel + 5 MCP + SSH добавляют >200ms к каждому action — что отключить первым?

---

## 13. Сессии, коллаборация и доверие
### Sessions, Collaboration & Trust

**Ссылки / Links:**
- [Collaboration](https://zed.dev/docs/collaboration)
- [Worktrees](https://zed.dev/docs/git#worktrees)

| Параметр | Значение |
|---|---|
| `session.trust_all_worktrees` | true |
| `calls.mute_on_join` | true |
| `calls.share_on_join` | true |

**Челлендж:**  
`trust_all_worktrees: true` — security audit: какие worktrees получают full agent tool access. Проверить calls defaults в team sessions. **Экономика риска:** один compromised worktree при trust_all = exposure всех MCP keys?

---

## 14. Сеть и прокси
### Network & Proxy

**Ссылки / Links:**
- [Configuring Zed — Network](https://zed.dev/docs/configuring-zed)

| Параметр | Значение |
|---|---|
| `proxy` | "" (пусто) |

**Челлендж:**  
При работе через SSH на eu-* / us-* проверить, нужен ли proxy для OpenAI/xAI API с remote host. **Экономика:** routing API calls через local vs remote — разница в latency и billing region.

---

## 15. Экономика AI-стека
### AI Stack Economics

**Ссылки / Links:**
- [OpenAI Pricing](https://openai.com/api/pricing/)
- [xAI API](https://docs.x.ai/docs/models)
- [Tavily Pricing](https://tavily.com/pricing)
- [Firecrawl Pricing](https://www.firecrawl.dev/pricing)
- [Brave Search API](https://brave.com/search/api/)

**Целевое задание / Master challenge:**  
Построить **единый месячный P&L** всего AI-стека Zed: LLM-подписки + pay-per-token + MCP API + инфраструктура SSH. Цель — определить breakeven-модель (какая комбинация даёт лучший cost-per-completed-task) и зафиксировать hard budget cap.

### Шаблон расчёта бюджета / Budget template

Заполнять еженедельно. Цены — актуальные на дату проверки (ссылки выше).

#### A. LLM-провайдеры (подписки + usage)

| Провайдер | Модель / роль | Тип оплаты | Запросов/день | Tokens in/out (ср.) | $/1M tokens | $/мес (подписка) | $/мес (usage) | $/мес (итого) |
|---|---|---|---|---|---|---|---|---|
| openai-subscribed | gpt-5.5 (agent default) | subscription + overage | | | | | | |
| x_ai | grok-code-fast-1 (inline) | pay-per-token | | | | — | | |
| x_ai | grok-4.3 (favorite) | pay-per-token | | | | — | | |

**Формула usage:**  
`$/мес (usage) = (tokens_in + tokens_out) / 1_000_000 × $/1M × 30`

**Множители из конфига:**
- `effort: medium` → оценить +20–40% tokens vs low
- `enable_thinking: true` → оценить +30–80% tokens (hidden reasoning)
- `default_profile: ask` → снижает tool-call overhead vs agent profile

#### B. MCP / Context Servers (API)

| Сервер | Вызовов/день | $/1000 calls | $/мес | Дублирует |
|---|---|---|---|---|
| mcp-server-tavily | | | | brave, firecrawl |
| mcp-server-brave-search | | | | tavily |
| mcp-server-firecrawl | | | | tavily (частично) |
| github-activity-summarizer | | local / free | 0 | — |
| serena-context-server | | local / free | 0 | — |

**Челлендж дедупликации:** оставить 1 primary search MCP + 1 fallback; отключить остальные на 2 недели и сравнить quality-of-answer.

#### C. External Agents (подписки)

| Агент | Подписка $/мес | Использован за 30 дней | $/активный день | Решение |
|---|---|---|---|---|
| claude-acp | | | | keep / drop |
| codex-acp | | | | keep / drop |
| github-copilot-cli | | | | keep / drop |
| gemini | | | | keep / drop |
| opencode | | | | keep / drop |
| …остальные 13 | | | | audit |

**Правило отсечения:** если `$ / использование < $5/мес` и агент не вызывался 30 дней → отключить.

#### D. Инфраструктура SSH

| Хост | Регион | $/мес (VPS) | Часов/нед через Zed | $/час | Нужен? |
|---|---|---|---|---|---|
| bit | ? | | | | primary |
| eu-swiss | CH | | | | |
| eu-helsinki | FI | | | | |
| us-sanfrancisco | US | | | | security review |
| us-losangeles | US | | | | |

#### E. Сводка

| Категория | $/мес |
|---|---|
| A. LLM | |
| B. MCP API | |
| C. Agent subscriptions | |
| D. SSH infra | |
| **ИТОГО** | |
| **Budget cap** | $___ |
| **Over/under** | |

#### F. KPI эффективности (экономические метрики)

| Метрика | Формула | Цель |
|---|---|---|
| Cost per completed task | total $/мес ÷ завершённые agent-задачи | < $0.50 |
| Cost per 1K LOC changed | total $/мес ÷ LOC в merged PRs | benchmark |
| Inline vs Agent split | % запросов inline / agent | inline > 60% для экономии |
| MCP waste ratio | duplicate search calls ÷ total search calls | < 10% |
| Idle agent cost | $ подписок неиспользуемых агентов | $0 |

#### G. Сценарии оптимизации

| Сценарий | Действие | Ожидаемая экономия |
|---|---|---|
| Conservative | `ask` profile + grok-fast inline + 1 search MCP | −40–60% LLM cost |
| Balanced | gpt-5.5 effort:low + thinking off для рутины | −25–35% tokens |
| Aggressive | drop 10+ unused agent_servers + consolidate SSH to `bit` | −$X subscriptions + infra |

---

## Сводная таблица приоритетов аудита
### Audit Priority Matrix

| Приоритет | Группа | Действие |
|---|---|---|
| P0 | SSH | Удалить дубликаты `bit` (сделано в settings.json), проверить root@us-sanfrancisco |
| P0 | Agent Servers | Заменить/удалить `your_agent` placeholder |
| P1 | AI Models | Заполнить шаблон §15, посчитать monthly cost |
| P1 | MCP | Дедупликация search-серверов (tavily/brave/firecrawl) |
| P2 | Typography | A/B тест font weights |
| P2 | Panels | Оптимизация ширины при 4 panel dock right |

---

## Исправления JSON
### JSON Fixes (applied in settings.json)

1. Удалены trailing commas в `agent.default_model` и `model_parameters`
2. Удалены 3 пустых дубликата `ssh_connections` с `host: "bit"`

Скопировать в Zed: `zed: open settings file` → merge с существующим конфигом.
