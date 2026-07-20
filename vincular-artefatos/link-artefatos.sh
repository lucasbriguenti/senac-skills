#!/usr/bin/env bash
# Cria links simbólicos entre a raiz do repositório atual e a pasta
# correspondente em SENAC.Modelos.Artefatos/artefatos/<projeto>.
# Uso: link-artefatos.sh [--projeto NOME] [--artefatos-path CAMINHO]
set -euo pipefail
shopt -s nullglob

PROJETO=""
ARTEFATOS_REPO=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --projeto) PROJETO="$2"; shift 2 ;;
    --artefatos-path) ARTEFATOS_REPO="$2"; shift 2 ;;
    *) echo "Argumento desconhecido: $1" >&2; exit 1 ;;
  esac
done

PROJECT_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "Erro: rode isso dentro de um repositório git." >&2
  exit 1
}

[[ -n "$PROJETO" ]] || PROJETO="$(basename "$PROJECT_ROOT")"
PARENT_DIR="$(dirname "$PROJECT_ROOT")"
[[ -n "$ARTEFATOS_REPO" ]] || ARTEFATOS_REPO="$PARENT_DIR/SENAC.Modelos.Artefatos"
ARTEFATOS_REPO="$(cd "$ARTEFATOS_REPO" 2>/dev/null && pwd)" || {
  echo "Erro: repositório SENAC.Modelos.Artefatos não encontrado em '$PARENT_DIR/SENAC.Modelos.Artefatos'." >&2
  echo "Clone-o como pasta irmã de '$PROJECT_ROOT', ou passe --artefatos-path <caminho>." >&2
  exit 1
}

SOURCE_DIR="$ARTEFATOS_REPO/artefatos/$PROJETO"
if [[ ! -d "$SOURCE_DIR" ]]; then
  echo "Erro: pasta de artefatos '$SOURCE_DIR' não existe." >&2
  echo "Projetos disponíveis em '$ARTEFATOS_REPO/artefatos':" >&2
  ls -1 "$ARTEFATOS_REPO/artefatos" >&2 2>/dev/null || true
  exit 1
fi

echo "Projeto:            $PROJETO"
echo "Pasta do projeto:   $PROJECT_ROOT"
echo "Fonte de artefatos: $SOURCE_DIR"
echo ""

resolve() {
  local p="$1" base="$2"
  [[ "$p" == /* ]] || p="$base/$p"
  local dir base_name resolved_dir
  dir="$(dirname "$p")"
  base_name="$(basename "$p")"
  if resolved_dir="$(cd "$dir" 2>/dev/null && pwd)"; then
    printf '%s/%s\n' "$resolved_dir" "$base_name"
  else
    printf '%s\n' "$p"
  fi
}

created=()
already_ok=()
conflicts=()

for entry in "$SOURCE_DIR"/* "$SOURCE_DIR"/.[!.]*; do
  [[ -e "$entry" ]] || continue
  name="$(basename "$entry")"
  dest="$PROJECT_ROOT/$name"

  if [[ -L "$dest" ]]; then
    current_target="$(readlink "$dest")"
    current_resolved="$(resolve "$current_target" "$PROJECT_ROOT")"
    target_resolved="$(resolve "$entry" "$PROJECT_ROOT")"
    if [[ "$current_resolved" == "$target_resolved" ]]; then
      already_ok+=("$name")
    else
      conflicts+=("$name (link aponta para: $current_target)")
    fi
    continue
  elif [[ -e "$dest" ]]; then
    conflicts+=("$name (já existe como arquivo/pasta real, não é link)")
    continue
  fi

  ln -s "$entry" "$dest"
  created+=("$name")
done

print_list() {
  local label="$1"; shift
  echo "$label ($#):"
  if (($# > 0)); then
    printf '  %s\n' "$@"
  fi
}

print_list "Criados agora" "${created[@]+"${created[@]}"}"
echo ""
print_list "Já vinculados" "${already_ok[@]+"${already_ok[@]}"}"
echo ""
print_list "Conflitos — resolva manualmente" "${conflicts[@]+"${conflicts[@]}"}"

GITIGNORE="$PROJECT_ROOT/.gitignore"
gitignore_added=()
if [[ -f "$GITIGNORE" ]]; then
  all_names=("${created[@]+"${created[@]}"}" "${already_ok[@]+"${already_ok[@]}"}")
  if [[ -s "$GITIGNORE" && "$(tail -c1 "$GITIGNORE")" != "" ]]; then
    echo "" >> "$GITIGNORE"
  fi
  for name in "${all_names[@]+"${all_names[@]}"}"; do
    if ! grep -qxF "$name" "$GITIGNORE" 2>/dev/null; then
      printf '%s\n' "$name" >> "$GITIGNORE"
      gitignore_added+=("$name")
    fi
  done
  echo ""
  print_list "Adicionados ao .gitignore" "${gitignore_added[@]+"${gitignore_added[@]}"}"
fi
