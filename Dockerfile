# https://malcoded.com/posts/angular-docker/
FROM node:16.13-alpine as node

WORKDIR /usr/src/app

COPY package*.json .npmrc ./

RUN npm ci

COPY . .

ARG CONFIGURATION=production
# npm run build also generates src/version.ts
# An empty CONFIGURATION builds the default configuration (environment.ts)
RUN npm run build -- ${CONFIGURATION:+--configuration $CONFIGURATION}

# Stage 2
FROM nginx:1.21-alpine

COPY --from=node /usr/src/app/dist/vocabulary-front-end /usr/share/nginx/html

COPY ./nginx.conf /etc/nginx/conf.d/default.conf

# Copying a default, self-signed certificate
COPY ./httpscertificate /httpscertificate
