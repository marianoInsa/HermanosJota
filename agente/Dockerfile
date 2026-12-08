FROM docker.io/library/node:22-alpine AS base
WORKDIR /app

FROM base AS dev
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .
USER node
EXPOSE 5000
CMD ["npm", "run", "dev"]

FROM base AS deps
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM base AS prod
ENV NODE_ENV=production
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node . .
USER node
EXPOSE 5000
CMD ["node", "server.js"]
