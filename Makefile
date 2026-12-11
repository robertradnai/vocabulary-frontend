# .env is optional; it may override IMAGE, CHROME_BIN, ...
-include .env

SHELL := /bin/bash

# Node version comes from .nvmrc. Loaded through nvm when it exists
# (locally); CI sets Node up itself (actions/setup-node), and the GitHub
# runner's preinstalled nvm doesn't know that Node, so CI skips nvm.
NVM_DIR ?= $(HOME)/.nvm
NODE_ENV_CMD = if [ -z "$$CI" ] && [ -s "$(NVM_DIR)/nvm.sh" ]; then . "$(NVM_DIR)/nvm.sh" && nvm use >/dev/null; fi
NODE = $(NODE_ENV_CMD) &&

# Browser for the headless Karma run: first one found, unless CHROME_BIN is set.
CHROME_BIN ?= $(shell for b in chromium chromium-browser google-chrome google-chrome-stable /snap/bin/chromium; do command -v $$b && break; done)
export CHROME_BIN

IMAGE ?= vocabulary_front_end

.PHONY: default setup check run build run_container clean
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

build:
	docker build -t $(IMAGE) --build-arg NODE_VERSION=$$(cat .nvmrc) .

run_container: build
	docker network create -d bridge vocabulary || :
	docker run --rm --network="vocabulary" -it -p 4200:80 -p 4201:443 vocabulary_front_end

clean:
	rm -rf node_modules dist coverage
