#!/bin/bash
# Build the static site and publish it to the EU server.
#
# This replaces `firebase deploy` for the marketing site. It needs no
# interactive login: an expired Firebase session is what left the live site
# two merged pull requests behind in December 2026.
#
# Each run uploads a new timestamped release and moves the `current` symlink,
# so rolling back is one symlink. The five most recent releases are kept.
#
# Usage:  ops/deploy-site.sh [--no-build]
set -euo pipefail

SERVER="${SITE_SERVER:-root@176.9.84.229}"
SSH_KEY="${SITE_SSH_KEY:-$HOME/.ssh/motres_ax42}"
BASE=/srv/motres/site
KEEP=5

cd "$(dirname "$0")/.."

if [ "${1:-}" != "--no-build" ]; then
  echo "==> building"
  npm run build
fi

[ -f out/index.html ] || { echo "out/index.html is missing - did the export run?"; exit 1; }
PAGES=$(find out -name '*.html' | wc -l)
echo "==> built $PAGES html files"

REL="$(git rev-parse --short HEAD)-$(date +%Y%m%d-%H%M)"
echo "==> uploading release $REL"
tar czf - -C out . | ssh -i "$SSH_KEY" "$SERVER" "
  set -e
  mkdir -p $BASE/releases/$REL
  tar xzf - -C $BASE/releases/$REL
  test -f $BASE/releases/$REL/index.html
  ln -sfn $BASE/releases/$REL $BASE/current
  # keep only the most recent releases
  ls -1dt $BASE/releases/*/ | tail -n +$((KEEP+1)) | xargs -r rm -rf
  echo \"   live: \$(readlink $BASE/current)\"
"

echo "==> checking the staging host"
for p in / /shop/ /zh/ /motors; do
  code=$(curl -sS -o /dev/null -w '%{http_code}' "https://eu1.emotres.com$p")
  echo "   $code  $p"
done
echo "==> done. Roll back with:  ssh $SERVER 'ln -sfn $BASE/releases/<older> $BASE/current'"
