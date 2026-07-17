---
name: vincular-artefatos
description: Cria links simbólicos entre a raiz do projeto atual e a pasta correspondente em SENAC.Modelos.Artefatos/artefatos/<projeto> (exemplo .agents, .clovis, .github, AGENTS.md, CLAUDE.md), funcionando igual em macOS e Windows. Agnóstico de ferramenta de IA — os scripts são bash/PowerShell puros e podem ser rodados por Claude Code, GitHub Copilot, outro assistente, ou diretamente pelo usuário no terminal. Use quando o usuário pedir para "vincular artefatos", "linkar .agents", "sincronizar artefatos localmente" ou algo parecido, em qualquer projeto (não só SIG).
---

# vincular-artefatos

Cria (ou verifica) links simbólicos entre a raiz do repositório atual e cada item de
topo dentro de `SENAC.Modelos.Artefatos/artefatos/<projeto>` (ex: `.agents`, `.clovis`,
`.github`, `AGENTS.md`, `CLAUDE.md` — o script sempre lê o que existe na pasta de
origem, então cobre itens novos automaticamente).

Os scripts (`link-artefatos.sh` e `link-artefatos.ps1`) não dependem de nenhuma
ferramenta de IA específica — são bash/PowerShell puros. Esta pasta inteira vive
dentro do repositório `SENAC.Modelos.Artefatos` (`skills/vincular-artefatos/`), então
qualquer assistente (Claude Code, GitHub Copilot, etc.) ou o próprio usuário pode
chamá-los diretamente pelo caminho onde estão, sem precisar instalar nada em pastas
específicas de uma ferramenta.

**Pré-requisito:** o repositório `SENAC.Modelos.Artefatos` precisa estar clonado como
pasta **irmã** do projeto atual (mesmo diretório pai), ex:

```
~/Projetos/SIG
~/Projetos/SENAC.Modelos.Artefatos
```

Se o layout do usuário for diferente, use `--artefatos-path` / `-ArtefatosPath` para
apontar o caminho manualmente.

---

## Passo 1 — Detectar o sistema operacional

Verificar o SO (ex: `uname` existe → macOS/Linux; caso contrário → Windows).

## Passo 2 — Rodar o script correspondente

Localizar o clone de `SENAC.Modelos.Artefatos` (pasta irmã do projeto atual) e rodar o
script que está em `skills/vincular-artefatos/` dentro dele — a partir da raiz do
projeto que você quer vincular:

**macOS/Linux:**
```bash
bash "<caminho-do-clone>/SENAC.Modelos.Artefatos/skills/vincular-artefatos/link-artefatos.sh"
```

**Windows (PowerShell):**
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<caminho-do-clone>\SENAC.Modelos.Artefatos\skills\vincular-artefatos\link-artefatos.ps1"
```

Se o diretório pai do projeto atual é o padrão (`~/Projetos` ou equivalente), o
caminho normalmente é só `../SENAC.Modelos.Artefatos/skills/vincular-artefatos/...`.

Se o usuário indicar um nome de projeto diferente do nome da pasta local, ou um
caminho diferente para `SENAC.Modelos.Artefatos`, passar:

- `--projeto NOME` / `-Projeto NOME`
- `--artefatos-path CAMINHO` / `-ArtefatosPath CAMINHO`

O script identifica o projeto atual via `git rev-parse --show-toplevel` e o nome da
pasta, localiza a pasta de artefatos, e para cada item de topo:

- Se **não existe** no destino → cria o link.
- Se **já é um link correto** → não faz nada (idempotente).
- Se **já existe como arquivo/pasta real, ou link apontando para outro lugar** →
  **não mexe** e reporta como conflito.

## Passo 3 — Resolver conflitos (se houver)

Nunca apagar ou sobrescrever automaticamente. Para cada conflito reportado pelo
script, mostrar ao usuário o item e perguntar como prosseguir (ex: renomear/mover o
que já existe, ou confirmar que pode apagar) — igual ao fluxo manual: perguntar antes
de qualquer ação destrutiva. Depois de resolvido, rodar o script de novo.

## Passo 4 — Erro de permissão no Windows

Criar link simbólico no Windows exige **Modo de Desenvolvedor** ativado (Configurações
→ Privacidade e segurança → Para desenvolvedores → Modo de desenvolvedor) **ou** rodar
o PowerShell como Administrador. O script detecta esse erro e já imprime essa
instrução — repassar ao usuário e pedir para rodar de novo depois de resolver.

## Observações

- Os links usam caminho absoluto (calculado no momento da criação), então funcionam
  independente de cada dev ter clonado os repositórios em pastas diferentes — desde
  que sejam **irmãs** uma da outra.
- Como o alvo do link é o arquivo real dentro do clone local de
  `SENAC.Modelos.Artefatos`, um `git pull` naquele repositório reflete automaticamente
  no projeto, sem precisar recriar o link.
- Esses links são específicos de cada máquina — recomendar adicionar os nomes ao
  `.gitignore` do projeto (perguntando antes de editar um `.gitignore` compartilhado).
- Não há etapa de instalação: os scripts já estão disponíveis assim que
  `SENAC.Modelos.Artefatos` é clonado como pasta irmã do projeto. Qualquer assistente
  de IA (ou o usuário direto no terminal) pode chamá-los pelo caminho descrito no
  Passo 2 — não é necessário copiá-los para a pasta de configuração de nenhuma
  ferramenta específica.
