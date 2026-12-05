# https://malcoded.com/posts/angular-docker/
# NODE_VERSION comes from .nvmrc (passed by the Makefile)
ARG NODE_VERSION
FROM node:${NODE_VERSION}-alpine as node

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm ci

COPY . .

ARG CONFIGURATION=production
# npm run build also generates src/version.ts
# An empty CONFIGURATION builds the default configuration (environment.ts)
RUN npm run build -- ${CONFIGURATION:+--configuration $CONFIGURATION}

# Stage 2
FROM nginx:1.21-alpine

COPY --from=node /usr/src/app/dist/vocabulary-front-end /usr/share/nginx/html

# Plain HTTP by default; the entrypoint script switches to TLS when a certificate
# and key are mounted at run time into /httpscertificate (never part of the image).
COPY ./docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY ./docker/nginx-tls.conf /etc/nginx/nginx-tls.conf
COPY ./docker/40-select-nginx-conf.sh /docker-entrypoint.d/40-select-nginx-conf.sh
