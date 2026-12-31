# Penghitung nilai BroomBack Island - image kecil, tanpa build step. Satu dependensi: pg.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY server.js db.js dbpantau.js ./
COPY inti ./inti
USER node
EXPOSE 8092
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8092/healthz >/dev/null || exit 1
CMD ["node", "server.js"]
