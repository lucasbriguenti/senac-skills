---
name: atualizar-esforco-remanescente
description: Atualiza esforcos no Azure DevOps (RemainingWork e Effort) com dados do Taskweb, ideal para pedidos como "atualizar esforcos no Azure", "atualizar taskweb azure" e "sincronizar apontamentos".
---

# atualizar-esforco-remanescente

## Objetivo

Executar o runner desta skill para atualizar esforco remanescente em Work Items.

## Como executar

1. Script:
   - `run.js` (no diretorio desta skill)
2. Comando base:
   - `node run.js`

## Instalacao

Antes do primeiro uso, instale as dependencias (uma vez, dentro do diretorio da skill):

`npm install`

## Arquivos de configuracao

1. `config.exemple.json`: modelo de configuracao da skill.
2. `config.json`: configuracao utilizada na execucao (contem apenas o `usuarioTask`, nunca o PAT).
3. O PAT do Azure DevOps **nao fica em nenhum arquivo**. Ele e guardado no cofre de credenciais nativo do sistema operacional via `@napi-rs/keyring`:
   - macOS -> Keychain
   - Windows -> Credential Manager
   - Linux -> Secret Service / keyutils

## Parametros

1. `--dataInicio=YYYY-MM-DD` (opcional, padrao: hoje)
2. `--dataFim=YYYY-MM-DD` (opcional, padrao: hoje)
3. `--setup` (roda o setup interativo, veja abaixo)
4. `--azureWorkItemAuthFallback=Password:<token>` (opcional, escape hatch — evite em uso normal pois expõe o token no historico do shell)

## Como obter o PAT do Azure DevOps (passo a passo)

Use este passo a passo se voce nunca criou um PAT.

1. Abra o Azure DevOps no navegador e faca login.
2. No canto superior direito, clique na sua foto de perfil.
3. Clique em **Personal access tokens**.
4. Clique em **+ New Token**.
5. Preencha:
   - **Name**: um nome facil de identificar (ex.: `Skill Esforco Remanescente`)
   - **Organization**: selecione a organizacao correta
   - **Expiration**: escolha uma validade (recomendado: curta, conforme politica da empresa)
   - **Scopes**: selecione apenas o necessario para Work Items
6. Clique em **Create**.
7. Copie o token na hora e guarde em local seguro (depois nao sera exibido novamente).

## Setup inicial (uma vez por maquina)

Rode o setup interativo:

`node run.js --setup`

Ele vai pedir:
1. O usuario do Taskweb (texto normal).
2. O PAT do Azure DevOps (digitacao **oculta**, nao aparece na tela nem fica no historico do terminal).

O PAT e salvo direto no cofre de credenciais do sistema operacional (ver acima) e o `config.json` guarda apenas o usuario. Repita esse comando sempre que rotacionar o PAT — ele sobrescreve o valor anterior no cofre.

Depois do setup, as execucoes normais nao precisam de nenhum parametro de credencial:

`node run.js --dataInicio=YYYY-MM-DD --dataFim=YYYY-MM-DD`

## Boas praticas de seguranca

1. Nunca informe o PAT via `--azurePat` ou qualquer outro argumento de linha de comando — isso fica no historico do shell. Use sempre `--setup`.
2. Nao compartilhe o PAT em chat, e-mail ou print.
3. Nao commite PAT em repositorio Git (o `config.json` nunca guarda o PAT, apenas o `usuarioTask`).
4. Se suspeitar de vazamento, revogue o token no Azure DevOps, gere outro e rode `--setup` de novo.
