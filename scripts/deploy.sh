#!/usr/bin/env bash
# Publica o site no VPS (deploy/README.md).
#   DEPLOY_HOST=usuario@host DEPLOY_KEY=~/.ssh/chave bash scripts/deploy.sh
# Com PUBLIC_CONTACT_FORM=true (e PUBLIC_TURNSTILE_SITEKEY) sobe também o servidor do
# formulário. Sem isso, o site vai sem formulário.
set -euo pipefail

: "${DEPLOY_HOST:?defina DEPLOY_HOST (usuario@host)}"
: "${DEPLOY_KEY:?defina DEPLOY_KEY (caminho da chave SSH)}"

cd "$(dirname "$0")/.."
base=/opt/sites-extras/gustavofranca

# O SHA publicado tem de descrever o que foi publicado.
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Há mudanças sem commit. Faça o commit antes de publicar." >&2
  exit 1
fi
sha=$(git rev-parse --short HEAD)

export PUBLIC_CONTACT_FORM="${PUBLIC_CONTACT_FORM:-false}"
export PUBLIC_HIDE_DRAFTS=true CONTENT_STRICT=true
rm -rf dist
npm run build
test -f dist/client/index.html || { echo "dist/client não foi gerado." >&2; exit 1; }
npm run audit:dist

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
tar -C dist/client -czf "$tmp/site.tar.gz" .

# O servidor sobe antes das páginas: formulário no ar sem ninguém para receber perderia a
# mensagem. --wait falha se o contêiner não ficar saudável, e aí as páginas não mudam.
if [ "$PUBLIC_CONTACT_FORM" = true ]; then
  tar -czf "$tmp/form.tar.gz" package.json package-lock.json dist \
    -C deploy/form Dockerfile compose.yml
  scp -i "$DEPLOY_KEY" "$tmp/form.tar.gz" "$DEPLOY_HOST:/tmp/portfolio-form-$sha.tar.gz"
  ssh -i "$DEPLOY_KEY" "$DEPLOY_HOST" bash -s -- "$sha" <<'REMOTE'
set -euo pipefail
export SHA=$1
archive=/tmp/portfolio-form-$SHA.tar.gz
mkdir -p /opt/portfolio
cd /opt/portfolio
rm -rf app.novo
mkdir app.novo
tar -xzf "$archive" -C app.novo
rm -f "$archive"
rm -rf app
mv app.novo app
cd app
docker compose up -d --build --wait
REMOTE
fi

scp -i "$DEPLOY_KEY" "$tmp/site.tar.gz" "$DEPLOY_HOST:/tmp/gustavofranca-$sha.tar.gz"

# O link é relativo (site -> releases/<sha>): o Caddy vê /opt/sites-extras como
# /srv-extras, e um caminho absoluto do host quebraria dentro do contêiner.
ssh -i "$DEPLOY_KEY" "$DEPLOY_HOST" bash -s -- "$base" "$sha" <<'REMOTE'
set -euo pipefail
base=$1
sha=$2
archive=/tmp/gustavofranca-$sha.tar.gz
mkdir -p "$base/releases"
cd "$base"

# Republicar o SHA que está no ar não mexe na pasta servida.
if [ "$(readlink site 2>/dev/null || true)" != "releases/$sha" ]; then
  rm -rf "releases/.$sha" "releases/$sha"
  mkdir "releases/.$sha"
  tar -xzf "$archive" -C "releases/.$sha"
  chmod -R u=rwX,go=rX "releases/.$sha"
  mv "releases/.$sha" "releases/$sha"
  touch "releases/$sha"
  # Troca atômica: cria o link ao lado e renomeia por cima.
  ln -sfn "releases/$sha" site.novo
  mv -Tf site.novo site
  echo "$sha" > ATUAL
fi
rm -f "$archive"

# Fica com as 3 releases mais novas; a que está no ar nunca é apagada.
current=$(readlink site)
ls -1dt releases/* | tail -n +4 | while read -r old; do
  [ "$old" = "$current" ] || rm -rf -- "$old"
done
REMOTE

echo "Publicado: $sha"
