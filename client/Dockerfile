FROM docker.io/library/node:22-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund \
  && mkdir -p /app/node_modules/.cache \
  && chown -R node:node /app/node_modules
COPY --chown=node:node . .
USER node
EXPOSE 3000
CMD ["npm", "start"]

FROM docker.io/library/node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG REACT_APP_API_URL=/api
ENV REACT_APP_API_URL=$REACT_APP_API_URL
ENV CI=true
RUN npm run build

FROM docker.io/nginxinc/nginx-unprivileged:alpine AS prod
USER root
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/40-env-config.sh /docker-entrypoint.d/40-env-config.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-env-config.sh /etc/nginx/templates/default.conf.template \
  && chmod +x /docker-entrypoint.d/40-env-config.sh
COPY --from=builder --chown=101:101 /app/build /usr/share/nginx/html
RUN touch /usr/share/nginx/html/env-config.js && chown 101:101 /usr/share/nginx/html/env-config.js
USER 101
ENV BACKEND_URL=http://backend:4000
ENV AGENTE_URL=http://agente:5000
ENV REACT_APP_API_URL=/api
ENV REACT_APP_AGENTE_URL=/agente
ENV REACT_APP_RECAPTCHA_SITE_KEY=
ENV REACT_APP_CARTO_API_KEY=
ENV NGINX_ENVSUBST_FILTER=^BACKEND_URL$
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
