---
name: commit-and-pr
description: Workflow completo de commit e PR no Azure DevOps — escolhe ou cria branch, gera mensagem de commit, valida com o usuário, faz push e abre o PR no navegador. Use quando o usuário pedir para commitar, subir PR, criar pull request, ou "commit e PR".
---

# commit-and-pr

Workflow completo: branch → staged changes → commit com mensagem validada → push → PR no Azure DevOps → URL + abrir no navegador.

---

## Passo 1 — Definir a branch

Verificar a branch atual:

```bash
git branch --show-current
```

Perguntar ao usuário:
- **Usar a branch atual?**
- **Criar uma nova branch?** → pedir o nome

Se nova:
```bash
git checkout -b <nome-da-branch>
```

---

## Passo 2 — Verificar se já existe commit ou se há mudanças pendentes

```bash
git status
git log --oneline -3
git diff --staged
```

**Avaliar o estado:**

- **Se não há nada staged e o último commit já contém as alterações esperadas** → o commit já foi feito, pular para o Passo 5 (push).
- **Se há arquivos staged** → seguir para o Passo 3 (gerar mensagem e commitar).
- **Se há arquivos modificados mas não staged** → mostrar os arquivos, perguntar o que deseja adicionar e sugerir `git add` nos relevantes. **Nunca usar `git add -A` ou `git add .` sem confirmação do usuário.**

> **REGRA ABSOLUTA — arquivos não staged:** Nunca adicionar ao commit arquivos untracked ou modificados que **não estejam já no stage** sem antes perguntar explicitamente ao usuário se deseja incluí-los. Isso inclui arquivos de configuração, scripts, skills ou qualquer outro arquivo que apareça como untracked no `git status`. O único conjunto de arquivos commitado deve ser exatamente o que o usuário já staged (ou aprovou explicitamente via `git add`).

---

## Passo 3 — Gerar mensagem de commit

Analisar o `git diff --staged` e gerar uma mensagem em **pt-BR** no formato Conventional Commits:

```
<tipo>(<escopo>): <descrição curta>

<corpo opcional explicando o porquê>
```

Tipos: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `style`, `perf`

**Mostrar a mensagem gerada ao usuário e aguardar confirmação ou edição antes de prosseguir.**

---

## Passo 4 — Commitar

```bash
git commit -m "<mensagem-confirmada>"
```

---

## Passo 5 — Push para o remoto

```bash
git push -u origin <branch>
```

---

## Passo 6 — Detectar repositório e projeto no Azure DevOps

Antes de criar o PR, extrair os dados do remote:

```bash
git remote get-url origin
```

O formato da URL é:
```
https://<org>@dev.azure.com/<org>/<project>/_git/<repo>
```

Exemplo: `https://SIG-DN@dev.azure.com/SIG-DN/SIG/_git/SENAC.PortalAluno.App`
→ `org = SIG-DN`, `project = SIG`, `repo = SENAC.PortalAluno.App`

Extrair o work item ID da branch — o último segmento após `/` sempre contém o número, possivelmente seguido de letras:

```bash
# Exemplos:
# feature/portalalunoapp/sp130/58412   → workItem = 58412
# feature/portalalunoapp/sp130/58412L  → workItem = 58412
git branch --show-current | grep -oE '[0-9]+[a-zA-Z]*$' | grep -oE '^[0-9]+'
```

**Antes de criar o PR, perguntar ao usuário qual a branch destino:**

> Para qual branch deseja abrir o PR?
> 1. **develop** (padrão)
> 2. **release**
> 3. **stage**
> 4. **main**

Usar a resposta como `targetRefName`. Se o usuário não responder ou confirmar sem escolher, usar `develop`.

**Formato da `description`:** apenas uma lista das alterações feitas, com base no `git diff --staged` e na mensagem de commit. **Nunca incluir seções como "Como testar", "Test plan", "Checklist" ou similares.**

```
## Alterações
- <item 1>
- <item 2>
```

Usar esses valores extraídos em `mcp__azure-devops__repo_create_pull_request`:

| Campo | Valor |
|---|---|
| `repositoryId` | `<repo>` extraído do remote |
| `project` | `<project>` extraído do remote |
| `title` | `[<branch-destino>] <mensagem do commit>` |
| `description` | Apenas a lista das alterações feitas — ver formato abaixo |
| `sourceRefName` | `refs/heads/<branch-atual>` |
| `targetRefName` | Branch destino escolhida pelo usuário (ver abaixo) |
| `workItems` | Extraído automaticamente da branch (ver abaixo) |

Após criar o PR, **sempre** chamar `mcp__azure-devops__repo_update_pull_request` para configurar:

| Campo | Valor |
|---|---|
| `autoComplete` | `true` |
| `deleteSourceBranch` | `true` |
| `transitionWorkItems` | `false` |

Isso garante que a branch de origem seja deletada automaticamente após o merge, sem alterar o status do Work Item associado.

---

## Passo 7 — Retornar URL e abrir no navegador

Montar a URL com os dados extraídos do remote:
```
https://dev.azure.com/<org>/<project>/_git/<repo>/pullrequest/<id>
```

Exibir a URL e executar:
```bash
open "<url-do-pr>"
```

---

## Observações

- O prefixo `[<branch-destino>]` no título do PR já é o padrão adotado neste projeto.
- **Nunca usar valores fixos de repositório ou projeto** — sempre extrair do `git remote get-url origin`.
- Se o push falhar por falta de permissão ou branch protegida, reportar ao usuário antes de tentar novamente.
