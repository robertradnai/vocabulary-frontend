#!/bin/sh
# Runs from /docker-entrypoint.d/ of the nginx image before nginx starts.
set -e
if [ -f /httpscertificate/nginx-selfsigned.crt ] && [ -f /httpscertificate/nginx-selfsigned.key ]; then
    cp /etc/nginx/nginx-tls.conf /etc/nginx/conf.d/default.conf
fi
