# Publicação

As páginas vão como arquivos estáticos, servidos pelo Caddy do Lumina. O formulário de
contato é a única parte com servidor: um contêiner Node que só o Caddy alcança. Blocos com
`TODO(gustavo)` ficam escondidos.

```
/opt/sites-extras/                      (no contêiner do Caddy: /srv-extras)
  caddy/gustavofranca.caddy             cópia de deploy/caddy/
  gustavofranca/releases/<sha>/         uma pasta por publicação (ficam 3)
  gustavofranca/site -> releases/<sha>  link relativo para a que está no ar
  gustavofranca/ATUAL                   SHA publicado

/opt/portfolio/                         servidor do formulário
  app/                                  deploy/form/ e o dist/ da última publicação
  config.env                            SMTP_HOST, SMTP_PORT, SMTP_USER, MAIL_FROM, CONTACT_TO
  segredos/*.env                        SMTP_PASS e TURNSTILE_SECRET, um por arquivo (600)
```

Mexer no Caddy, no Lumina ou no DNS só com confirmação na hora, e com cópia do arquivo
atual para voltar.

## Primeira vez: páginas

1. Copiar `deploy/caddy/gustavofranca.caddy` para `/opt/sites-extras/caddy/`.
2. No compose do Lumina, montar `/opt/sites-extras:/srv-extras:ro`; no Caddyfile dele,
   `import /srv-extras/caddy/*.caddy`.
3. Publicar os arquivos (abaixo) antes de recarregar o Caddy.
4. Validar e recarregar o Caddy (`caddy validate`, depois `caddy reload`).

## Primeira vez: formulário

1. Criar `/opt/portfolio/config.env` com os valores do `.env.example` (sem os segredos).
2. Mandar cada segredo pela entrada padrão, sem mostrar o valor:

   ```bash
   SEGREDO=... DEPLOY_HOST=... DEPLOY_KEY=... bash scripts/deploy-secret.sh SMTP_PASS
   ```

3. Publicar com `PUBLIC_CONTACT_FORM=true` (abaixo). O contêiner sobe antes das páginas.

O Caddy já precisa ter a rota `/api/*` de `deploy/caddy/` antes do passo 3. Sem o contêiner,
só essa rota dá erro 502; as páginas seguem no ar.

## Publicar

Com a árvore do Git limpa, no Git Bash:

```bash
DEPLOY_HOST=usuario@host DEPLOY_KEY=~/.ssh/chave \
  PUBLIC_CONTACT_FORM=true PUBLIC_TURNSTILE_SITEKEY=<chave pública> \
  bash scripts/deploy.sh
```

Sem `PUBLIC_CONTACT_FORM=true` o site vai sem formulário e o contêiner não muda.
`PUBLIC_WHATSAPP` é opcional (ambiente ou `.env`).

## Voltar

No VPS. As páginas, para a release anterior (não precisa recarregar o Caddy):

```bash
cd /opt/sites-extras/gustavofranca
ls -1t releases            # escolha o <sha>
ln -sfn releases/<sha> site.novo && mv -Tf site.novo site
echo <sha> > ATUAL
```

O servidor do formulário, para a imagem anterior ou desligado:

```bash
cd /opt/portfolio/app
docker image ls portfolio-form                       # escolha o <sha>
SHA=<sha> docker compose up -d --no-build --wait
SHA=<sha> docker compose down                        # desliga; publique sem o formulário
```
