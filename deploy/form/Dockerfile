# syntax=docker/dockerfile:1

# Servidor do formulário (/api/contato), com o dist/ já gerado por scripts/deploy.sh: o VPS
# tem 1 vCPU e não precisa rodar o build do Astro. A imagem com build é o Dockerfile da raiz.
FROM node:24-alpine@sha256:8a32c8cf649a49915a66e81e7a609223c708d0adabf288ee3f4077d765542f85
WORKDIR /app
# Os motivos de cada variável estão no Dockerfile da raiz.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4321
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY dist ./dist
USER node
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:4321/ || exit 1
CMD ["node", "./dist/server/entry.mjs"]
