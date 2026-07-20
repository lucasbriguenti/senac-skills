---
name: vincular-artefatos
description: Cria links simbólicos entre a raiz do projeto atual e a pasta correspondente em SENAC.Modelos.Artefatos/artefatos/<projeto> (exemplo .agents, .clovis, .github, AGENTS.md, CLAUDE.md), funcionando igual em macOS e Windows. Use quando o usuário pedir para "vincular artefatos", "linkar .agents", "sincronizar artefatos localmente" ou algo parecido, em qualquer projeto (não só SIG).
---

# vincular-artefatos

Cria (ou verifica) links simbólicos entre a raiz do repositório atual e cada item de
topo dentro de `SENAC.Modelos.Artefatos/artefatos/<projeto>` (ex: `.agents`, `.clovis`,
`.github`, `AGENTS.md`, `CLAUDE.md` — o script sempre lê o que existe na pasta de
origem, então cobre itens novos automaticamente).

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

**macOS/Linux:**
```bash
bash "$HOME/.claude/skills/vincular-artefatos/link-artefatos.sh"
```

**Windows (PowerShell):**
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.claude\skills\vincular-artefatos\link-artefatos.ps1"
```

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
- Esses links são específicos de cada máquina, então o script adiciona
  automaticamente cada nome ao `.gitignore` do projeto, sem perguntar — mas só
  quando o repositório já possui um `.gitignore`. Se não possuir, nada é criado
  nem perguntado; o script apenas relata o vínculo normalmente.
- Instalação em outra máquina: copiar esta pasta inteira para
  `~/.claude/skills/vincular-artefatos/` (mesmo caminho em qualquer SO).
