#!/bin/sh
set -eu

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

API_URL="$(escape_js "${REACT_APP_API_URL:-/api}")"
SITE_KEY="$(escape_js "${REACT_APP_RECAPTCHA_SITE_KEY:-}")"
CARTO_KEY="$(escape_js "${REACT_APP_CARTO_API_KEY:-}")"

cat <<EOF > /usr/share/nginx/html/env-config.js
window.__ENV__ = {
  REACT_APP_API_URL: "${API_URL}",
  REACT_APP_RECAPTCHA_SITE_KEY: "${SITE_KEY}",
  REACT_APP_CARTO_API_KEY: "${CARTO_KEY}"
};
EOF

BACKEND_ORIGIN="${BACKEND_URL:-http://backend:4000}"
BACKEND_ORIGIN="${BACKEND_ORIGIN%/}"
HOST_NO_SCHEME="${BACKEND_ORIGIN#*://}"
BACKEND_HOST="${HOST_NO_SCHEME%%/*}"
BACKEND_SNI="${BACKEND_HOST%%:*}"

RESOLVERS="$(awk '/^nameserver[ \t]+/{ip=$2; if (ip ~ /:/) ip="[" ip "]"; printf "%s ", ip}' /etc/resolv.conf | sed 's/[[:space:]]*$//')"
RESOLVERS="${RESOLVERS:-127.0.0.11}"

cat <<EOF > /etc/nginx/conf.d/backend-upstream.inc
resolver ${RESOLVERS} valid=30s ipv6=off;
set \$backend_origin "$(escape_js "${BACKEND_ORIGIN}")";
set \$backend_host "$(escape_js "${BACKEND_HOST}")";
set \$backend_sni "$(escape_js "${BACKEND_SNI}")";
EOF
