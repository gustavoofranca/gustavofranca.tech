# Publicação estática

O site vai como arquivos estáticos, servidos pelo Caddy do Lumina: sem Node e sem
formulário. Blocos com `TODO(gustavo)` ficam escondidos.

```
/opt/sites-extras/                      (no contêiner do Caddy: /srv-extras)
  caddy/gustavofranca.caddy             cópia de deploy/caddy/
  gustavofranca/releases/<sha>/         uma pasta por publicação (ficam 3)
  gustavofranca/site -> releases/<sha>  link relativo para a que está no ar
  gustavofranca/ATUAL                   SHA publicado
```

## Primeira vez

1. Copiar `deploy/caddy/gustavofranca.caddy` para `/opt/sites-extras/caddy/`.
2. No compose do Lumina, montar `/opt/sites-extras:/srv-extras:ro`; no Caddyfile dele,
   `import /srv-extras/caddy/*.caddy`.
3. Publicar os arquivos (abaixo) antes de recarregar o Caddy.
4. Validar e recarregar o Caddy (`caddy validate`, depois `caddy reload`).

Mexer no Caddy, no Lumina ou no DNS só com confirmação na hora, e com cópia do Caddyfile
atual para voltar.

## Publicar

Com a árvore do Git limpa, no Git Bash:

```bash
DEPLOY_HOST=usuario@host DEPLOY_KEY=~/.ssh/chave bash scripts/deploy-static.sh
```

`PUBLIC_WHATSAPP` é opcional (ambiente ou `.env`).

## Voltar para a release anterior

No VPS. Não precisa recarregar o Caddy.

```bash
cd /opt/sites-extras/gustavofranca
ls -1t releases            # escolha o <sha>
ln -sfn releases/<sha> site.novo && mv -Tf site.novo site
echo <sha> > ATUAL
```
