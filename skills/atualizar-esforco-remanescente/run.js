#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONFIG_PATH = path.join(__dirname, "config.json");
const CONFIG_EXAMPLE_PATH = path.join(__dirname, "config.exemple.json");
const NODE_MODULES_PATH = path.join(__dirname, "node_modules");
const KEYRING_SERVICE = "atualizar-esforco-remanescente";
const MIN_NODE_VERSION = [14, 8, 0];

function checkNodeVersion() {
  const parts = process.versions.node.split(".").map(Number);
  for (let i = 0; i < MIN_NODE_VERSION.length; i += 1) {
    const current = parts[i] ?? 0;
    const min = MIN_NODE_VERSION[i];
    if (current > min) break;
    if (current < min) {
      throw new Error(
        `Node.js ${MIN_NODE_VERSION.join(".")} ou superior e necessario (versao detectada: ${process.versions.node}). Este script usa top-level await, indisponivel em versoes mais antigas. Atualize o Node.js e tente novamente.`,
      );
    }
  }
}

function missingDependenciesHelp() {
  return `Dependencias nao instaladas.\nRode primeiro (uma vez, dentro da pasta da skill):\n  cd ${quoteArg(__dirname)}\n  npm install\ne tente novamente.`;
}

function checkNodeModules() {
  if (!fs.existsSync(NODE_MODULES_PATH)) {
    throw new Error(missingDependenciesHelp());
  }
}

async function loadKeyringEntry() {
  try {
    const mod = await import("@napi-rs/keyring");
    return mod.Entry;
  } catch (error) {
    throw new Error(missingDependenciesHelp());
  }
}

async function resolveFetch() {
  if (globalThis.fetch) return globalThis.fetch;
  try {
    const mod = await import("node-fetch");
    return mod.default;
  } catch (error) {
    throw new Error(missingDependenciesHelp());
  }
}

try {
  checkNodeVersion();
  checkNodeModules();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

// fetch nativo so existe a partir do Node 18; em versoes anteriores cai para o pacote node-fetch.
let fetchImpl;
let Entry;
try {
  fetchImpl = await resolveFetch();
  Entry = await loadKeyringEntry();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

function patHelpText() {
  return [
    "Como obter o PAT do Azure DevOps:",
    "1. Abra o Azure DevOps no navegador e faca login.",
    "2. No canto superior direito, clique na sua foto de perfil.",
    "3. Clique em Personal access tokens.",
    "4. Clique em + New Token.",
    "5. Preencha Name (ex.: Skill Esforco Remanescente), Organization, Expiration (recomendado: curta) e Scopes (apenas o necessario para Work Items).",
    "6. Clique em Create.",
    "7. Copie o token na hora e guarde em local seguro (depois nao sera exibido novamente).",
    `Depois, rode: ${buildRunCommand()} --setup`,
  ].join("\n");
}

function quoteArg(value) {
  return `"${String(value).replaceAll('"', '\\"')}"`;
}

function buildRunCommand() {
  const relativePath = path.relative(process.cwd(), __filename);
  const scriptPath =
    relativePath && relativePath.length > 0 ? relativePath : __filename;
  return `node ${quoteArg(scriptPath)}`;
}

function parseArgs(argv) {
  const args = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const raw = arg.slice(2);
    const eq = raw.indexOf("=");
    if (eq === -1) {
      args[raw] = "true";
    } else {
      args[raw.slice(0, eq)] = raw.slice(eq + 1);
    }
  }
  return args;
}

function ask(promptText) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(promptText, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(promptText) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const originalWriteToOutput = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (stringToWrite) => {
      if (stringToWrite.startsWith(promptText)) {
        originalWriteToOutput(promptText);
      }
    };
    rl.question(promptText, (answer) => {
      if (rl.history) rl.history = rl.history.slice(1);
      rl.close();
      process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

function describeKeyringBackend() {
  if (process.platform === "darwin") return "macOS Keychain";
  if (process.platform === "win32") return "Windows Credential Manager";
  return "Secret Service/keyutils do Linux";
}

function keyringAccount(usuarioTask) {
  return String(usuarioTask).trim().toLowerCase();
}

function getStoredPat(usuarioTask) {
  try {
    const entry = new Entry(KEYRING_SERVICE, keyringAccount(usuarioTask));
    return entry.getPassword();
  } catch {
    return undefined;
  }
}

function setStoredPat(usuarioTask, pat) {
  const entry = new Entry(KEYRING_SERVICE, keyringAccount(usuarioTask));
  entry.setPassword(pat);
}

async function runSetup(args) {
  const usuarioTask = args.usuarioTask || (await ask("Usuario Taskweb: "));
  if (!usuarioTask) {
    throw new Error("Usuario Taskweb nao informado.");
  }

  const pat = await askHidden(
    "PAT do Azure DevOps (digitacao oculta): ",
  );
  if (!pat) {
    throw new Error("PAT nao informado.");
  }

  const config = fs.existsSync(CONFIG_PATH)
    ? readJsonFile(CONFIG_PATH)
    : readJsonFile(CONFIG_EXAMPLE_PATH);

  if (!config.singleSetup) config.singleSetup = {};
  config.singleSetup.usuarioTask = usuarioTask;
  delete config.singleSetup.azurePat;
  writeConfig(config);

  setStoredPat(usuarioTask, pat);

  console.log(
    `Setup concluido. PAT armazenado em ${describeKeyringBackend()} para o usuario ${usuarioTask.toUpperCase()}.`,
  );
  console.log("O PAT nunca fica em texto puro no config.json.");
}

function round2(value) {
  return Number(Number(value).toFixed(2));
}

function parseNumber(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function formatDateYYYYMMDD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dateOnly(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function normalizeDateRange(startDate, endDate) {
  if (startDate <= endDate) {
    return { dataInicio: startDate, dataFim: endDate };
  }
  return { dataInicio: endDate, dataFim: startDate };
}

function parseDateInput(input, fallbackDate) {
  if (!input || input === "hoje") return new Date(fallbackDate);
  const normalized = String(input).trim();
  const isoDateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (isoDateOnlyMatch) {
    const year = Number(isoDateOnlyMatch[1]);
    const month = Number(isoDateOnlyMatch[2]);
    const day = Number(isoDateOnlyMatch[3]);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      throw new TypeError(`Data invalida: ${input}`);
    }
    return date;
  }
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError(`Data invalida: ${input}`);
  }
  return date;
}

function readJsonFile(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  return JSON.parse(content);
}

function createConfigFromExample(args) {
  if (!fs.existsSync(CONFIG_EXAMPLE_PATH)) {
    throw new Error(
      `Arquivo de exemplo nao encontrado: ${CONFIG_EXAMPLE_PATH}. Nao foi possivel criar o config.json automaticamente.`,
    );
  }

  if (!args.usuarioTask) {
    throw new Error(
      `Arquivo de configuracao nao encontrado: ${CONFIG_PATH}.\nRode o setup (uma vez) para configurar o usuario e guardar o PAT no cofre de credenciais do sistema:\n${buildRunCommand()} --setup`,
    );
  }

  const configFromExample = readJsonFile(CONFIG_EXAMPLE_PATH);
  configFromExample.singleSetup = configFromExample.singleSetup ?? {};
  configFromExample.singleSetup.usuarioTask = args.usuarioTask;
  delete configFromExample.singleSetup.azurePat;
  writeConfig(configFromExample);
  console.log("Arquivo config.json criado a partir de config.exemple.json");
  return configFromExample;
}

function readConfig(args) {
  if (fs.existsSync(CONFIG_PATH)) {
    return readJsonFile(CONFIG_PATH);
  }
  return createConfigFromExample(args);
}

function writeConfig(config) {
  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

function ensureHttpPermission(config) {
  if (config?.permissions?.allowHttpRequests !== true) {
    throw new Error(
      "Permissao HTTP desativada no config.json (allowHttpRequests deve ser true).",
    );
  }
}

function resolveSingleSetup(config, args) {
  if (!config.singleSetup) config.singleSetup = {};

  let changed = false;

  if (!config.singleSetup.usuarioTask) {
    if (!args.usuarioTask) {
      throw new Error(
        `Usuario Taskweb nao configurado. Rode o setup:\n${buildRunCommand()} --setup`,
      );
    }
    config.singleSetup.usuarioTask = args.usuarioTask;
    changed = true;
  }

  if ("azurePat" in config.singleSetup) {
    delete config.singleSetup.azurePat;
    changed = true;
  }

  if (changed) writeConfig(config);
}

function getAuthBase(config, args) {
  const usuarioTask = config?.singleSetup?.usuarioTask;
  const pat = usuarioTask ? getStoredPat(usuarioTask) : undefined;
  if (pat) return `Password:${pat}`;

  if (args.azureWorkItemAuthFallback) {
    return args.azureWorkItemAuthFallback;
  }

  throw new Error(
    `PAT do Azure DevOps nao encontrado em ${describeKeyringBackend()}.\n\n${patHelpText()}`,
  );
}

function buildApontamentosUrl(config, usuarioTask, dataInicio, dataFim) {
  const url = new URL("/api/task/apontamentos", config.fixed.apiBase);
  url.searchParams.set("usuarioTask", usuarioTask.toUpperCase());
  url.searchParams.set("data", formatDateYYYYMMDD(dataInicio));
  url.searchParams.set("dataFinal", formatDateYYYYMMDD(dataFim));
  return url.toString();
}

async function fetchApontamentos(config, usuarioTask, dataInicio, dataFim) {
  console.log(
    `Consultando apontamentos para ${usuarioTask.toUpperCase()} de ${formatDateYYYYMMDD(dataInicio)} ate ${formatDateYYYYMMDD(dataFim)}`,
  );
  const response = await fetchImpl(
    buildApontamentosUrl(config, usuarioTask, dataInicio, dataFim),
    {
      method: "GET",
      headers: {
        usuario: config.fixed.thorUsuario,
        senha: config.fixed.thorSenha,
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Erro ao buscar apontamentos: HTTP ${response.status}`);
  }

  const data = await response.json();
  console.log(
    `Apontamentos recebidos: ${Array.isArray(data) ? data.length : 0}`,
  );
  return Array.isArray(data) ? data : [];
}

async function fetchWorkItem(config, task, authHeader) {
  const url = `${config.fixed.azureBaseUrl}/_apis/wit/workitems/${task}`;
  console.log(`Consultando Work Item ${task}`);
  const response = await fetchImpl(url, {
    method: "GET",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        `Erro ao buscar Work Item ${task}: HTTP 401 (PAT invalido ou expirado).\n\n${patHelpText()}`,
      );
    }
    throw new Error(
      `Erro ao buscar Work Item ${task}: HTTP ${response.status}`,
    );
  }

  return response.json();
}

async function patchWorkItem(config, task, authHeader, remainingWork, effort) {
  const url = `${config.fixed.azureBaseUrl}/_apis/wit/workitems/${task}?api-version=5.0`;
  const body = [
    {
      op: "add",
      path: "/fields/Microsoft.VSTS.Scheduling.RemainingWork",
      value: remainingWork,
    },
    {
      op: "add",
      path: "/fields/Microsoft.VSTS.Scheduling.Effort",
      value: effort,
    },
  ];

  console.log(
    `Atualizando Work Item ${task} com RemainingWork=${remainingWork} e Effort=${effort}`,
  );
  return fetchImpl(url, {
    method: "PATCH",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json-patch+json",
    },
    body: JSON.stringify(body),
  });
}

function calcRemainingWork(estimativa, apontamentoTotal, currentRemainingWork) {
  if (currentRemainingWork <= 0) return 0;
  return round2(Math.max(estimativa - apontamentoTotal, 0));
}

function getFieldValueInsensitive(source, key) {
  if (!source || typeof source !== "object") return undefined;
  if (key in source) return source[key];
  const lowerKey = key.toLowerCase();
  const entry = Object.entries(source).find(
    ([currentKey]) => currentKey.toLowerCase() === lowerKey,
  );
  return entry?.[1];
}

function getFirstExistingField(source, candidates) {
  for (const candidate of candidates) {
    const value = getFieldValueInsensitive(source, candidate);
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return undefined;
}

function formatHorarioValue(value) {
  if (value === undefined || value === null) return "-";
  const text = String(value).trim();
  return text.length > 0 ? text : "-";
}

function extractHorarios(apontamento) {
  const inicio = getFirstExistingField(apontamento, [
    "HoraInicio",
    "HoraInicial",
    "Inicio",
    "DataHoraInicio",
    "DataInicio",
    "HorarioInicio",
  ]);
  const fim = getFirstExistingField(apontamento, [
    "HoraFim",
    "HoraFinal",
    "Fim",
    "DataHoraFim",
    "DataFim",
    "HorarioFim",
  ]);

  return {
    horarioInicio: formatHorarioValue(inicio),
    horarioFim: formatHorarioValue(fim),
  };
}

function printProcessedTable(items) {
  console.log("| task | status | horarioInicio | horarioFim |");
  console.log("| --- | --- | --- | --- |");
  for (const item of items) {
    console.log(
      `| ${item.task} | ${item.status} | ${item.horarioInicio} | ${item.horarioFim} |`,
    );
  }
}

function printSyncedTable(items) {
  console.log("Quadro de tarefas sincronizadas e horarios:");
  console.log("| task | horarioInicio | horarioFim |");
  console.log("| --- | --- | --- |");
  for (const item of items.filter((current) => current.status === "ok")) {
    console.log(`| ${item.task} | ${item.horarioInicio} | ${item.horarioFim} |`);
  }
}

async function run() {
  const args = parseArgs(process.argv.slice(2));

  if (args.setup === "true") {
    await runSetup(args);
    return;
  }

  const config = readConfig(args);

  console.log("Iniciando atualizacao de esforco remanescente");

  ensureHttpPermission(config);
  resolveSingleSetup(config, args);

  const today = dateOnly(new Date());
  const parsedDataInicio = dateOnly(parseDateInput(args.dataInicio, today));
  const parsedDataFim = dateOnly(parseDateInput(args.dataFim, today));
  const { dataInicio, dataFim } = normalizeDateRange(
    parsedDataInicio,
    parsedDataFim,
  );

  if (dataFim > today) {
    throw new Error("Validacao: dataFim nao pode ser maior que a data atual.");
  }

  const usuarioTask = config.singleSetup.usuarioTask;
  const authBase = getAuthBase(config, args);
  const authHeader = `Basic ${Buffer.from(authBase, "utf8").toString("base64")}`;

  const apontamentos = await fetchApontamentos(
    config,
    usuarioTask,
    dataInicio,
    dataFim,
  );
  const validos = apontamentos.filter((item) => parseNumber(item.Task) > 0);
  console.log(`Itens validos encontrados: ${validos.length}`);

  const processed = [];
  let sucessoGeral = true;

  for (const item of validos) {
    const task = parseNumber(item.Task);
    const estimativa = parseNumber(item.Estimativa);
    const apontamentoTotal = parseNumber(item.ApontamentoTotal);
    const esforcoExecutado = round2(apontamentoTotal);
    const { horarioInicio, horarioFim } = extractHorarios(item);

    console.log(`Processando task ${task}`);

    try {
      const workItem = await fetchWorkItem(config, task, authHeader);
      const currentRemainingWork = parseNumber(
        workItem?.fields?.["Microsoft.VSTS.Scheduling.RemainingWork"],
      );
      const esforcoRemanescente = calcRemainingWork(
        estimativa,
        apontamentoTotal,
        currentRemainingWork,
      );

      console.log(
        `Task ${task}: RemainingWork atual=${currentRemainingWork}, remanescente calculado=${esforcoRemanescente}, esforco executado=${esforcoExecutado}`,
      );

      const patchResponse = await patchWorkItem(
        config,
        task,
        authHeader,
        esforcoRemanescente,
        esforcoExecutado,
      );

      const status = patchResponse.status === 200 ? "ok" : "error";
      console.log(
        `Task ${task}: PATCH retornou HTTP ${patchResponse.status} -> ${status}`,
      );
      if (patchResponse.status === 401) {
        console.error(`\n${patHelpText()}`);
      }
      if (status !== "ok") sucessoGeral = false;
      processed.push({ task, status, horarioInicio, horarioFim });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Erro ao processar task ${task}: ${message}`);
      sucessoGeral = false;
      processed.push({ task, status: "error", horarioInicio, horarioFim });
    }
  }

  printProcessedTable(processed);
  console.log("");
  printSyncedTable(processed);
  console.log("");
  console.log(`sucessoGeral: ${sucessoGeral}`);
  console.log(
    sucessoGeral
      ? "Esforco remanescente atualizado com sucesso!"
      : "Falha ao atualizar o esforco remanescente.",
  );
}

try {
  await run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
