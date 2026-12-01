# .env is optional; it may override FRONT_END_VERSION, DOCKER_REPOSITORY, ...
-include .env

SHELL := /bin/bash

# Node version comes from .nvmrc. Loaded through nvm when it exists
# (locally); CI sets Node up itself (actions/setup-node).
NVM_DIR ?= $(HOME)/.nvm
NODE_ENV_CMD = if [ -s "$(NVM_DIR)/nvm.sh" ]; then . "$(NVM_DIR)/nvm.sh" && nvm use >/dev/null; fi
NODE = $(NODE_ENV_CMD) &&

# Browser for the headless Karma run: first one found, unless CHROME_BIN is set.
CHROME_BIN ?= $(shell for b in chromium chromium-browser google-chrome google-chrome-stable /snap/bin/chromium; do command -v $$b && break; done)
export CHROME_BIN

# Empty CONFIGURATION builds the default configuration (the config stack does).
CONFIGURATION ?= production
IMAGE ?= vocabulary_front_end
FRONT_END_VERSION ?= 0.1.0-SNAPSHOT
export FRONT_END_VERSION

.PHONY: default setup check run build run_container publish update_version clean
default: run

setup: node_modules/.package-lock.json

node_modules/.package-lock.json: package.json package-lock.json .nvmrc
	$(NODE) npm ci

check: setup
	$(NODE) npm run lint
	$(NODE) node scripts/check-contract-coverage.js
	$(NODE) npm run depcheck
	$(NODE) npm test -- --watch=false --browsers=ChromeHeadlessNoSandbox
	$(NODE) npm run build -- --configuration production

# Dev server on localhost:4200; /api/vocabulary is proxied to the srv on 127.0.0.1:5000.
run: setup
	$(NODE) npm start

update_version:
	$(NODE) npm run update-version

build: update_version
	docker build -t $(IMAGE) --build-arg NODE_VERSION=$$(cat .nvmrc) --build-arg CONFIGURATION=${CONFIGURATION} .

run_container: build
	docker network create -d bridge vocabulary || :
	docker run --rm --network="vocabulary" -it -p 4200:80 -p 4201:443 vocabulary_front_end

publish:
	sudo docker tag $(IMAGE) robertradnai/vocabulary_front_end:${FRONT_END_VERSION}
	sudo docker push robertradnai/vocabulary_front_end:${FRONT_END_VERSION}

clean:
	rm -rf node_modules dist coverage src/version.ts
