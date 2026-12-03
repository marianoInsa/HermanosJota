#!/bin/sh
set -eu

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

API_URL="$(escape_js "${REACT_APP_API_URL:-/api}")"
SITE_KEY="$(escape_js "${REACT_APP_RECAPTCHA_SITE_KEY:-}")"

cat <<EOF > /usr/share/nginx/html/env-config.js
window.__ENV__ = {
  REACT_APP_API_URL: "${API_URL}",
  REACT_APP_RECAPTCHA_SITE_KEY: "${SITE_KEY}"
};
EOF
