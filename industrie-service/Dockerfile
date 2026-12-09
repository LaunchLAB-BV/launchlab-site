# syntax=docker/dockerfile:1
# ---------- Build: frontend bundelen ----------
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Optioneel extra CA-certificaat (bedrijfsproxy): docker build --secret id=extra_ca,src=pad/naar/ca.crt .
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca npm_config_cafile=/run/secrets/extra_ca; fi; \
    npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# ---------- Runtime: alleen server + gebouwde frontend ----------
FROM node:22-slim AS runtime
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca npm_config_cafile=/run/secrets/extra_ca; fi; \
    npm ci --omit=dev && npm cache clean --force
COPY server ./server
# De API importeert ../src/services.js (ai.js) en ../src/klanten.js (klantenbestand + autorisatie).
# Neem deze gedeelde bestanden mee in de runtime-image.
COPY --from=build /app/src/services.js ./src/
COPY --from=build /app/src/klanten.js ./src/
COPY --from=build /app/dist ./dist
# Controleer tijdens docker build alle runtime-imports, niet pas na containerstart.
RUN node --disable-warning=ExperimentalWarning --input-type=module -e "await import('./server/index.js'); console.log('Runtime module imports OK')"
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
