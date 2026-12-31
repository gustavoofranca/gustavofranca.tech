#!/usr/bin/env bash
# Grava um segredo do formulário no VPS, pela entrada padrão do ssh: o valor não aparece na
# tela nem na linha de comando (deploy/README.md).
#   SEGREDO=... DEPLOY_HOST=usuario@host DEPLOY_KEY=~/.ssh/chave bash scripts/deploy-secret.sh SMTP_PASS
set -euo pipefail

: "${DEPLOY_HOST:?defina DEPLOY_HOST (usuario@host)}"
: "${DEPLOY_KEY:?defina DEPLOY_KEY (caminho da chave SSH)}"
: "${SEGREDO:?defina SEGREDO}"

case "${1:-}" in
  SMTP_PASS | TURNSTILE_SECRET) name=$1 ;;
  *)
    echo "Uso: deploy-secret.sh SMTP_PASS | TURNSTILE_SECRET" >&2
    exit 1
    ;;
esac

printf '%s=%s\n' "$name" "$SEGREDO" | tr -d '\r' |
  ssh -i "$DEPLOY_KEY" "$DEPLOY_HOST" \
    "umask 077 && mkdir -p /opt/portfolio/segredos && cat > /opt/portfolio/segredos/$name.env"
echo "Gravado no VPS: $name"
