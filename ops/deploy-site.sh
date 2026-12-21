#!/usr/bin/env bash
#
# Deploy the emotres.com static site to the EU box (176.9.84.229).
#
# The site is served from /srv/motres/site/current, a symlink into
# /srv/motres/site/releases/<sha>-<date>. A deploy copies a new release
# alongside the old one and moves the symlink: the switch is one atomic
# operation, and the previous release stays on disk, so a rollback is the
# same move in reverse and takes a second.
#
#   bash ops/deploy-site.sh              # build, upload, switch, verify
#   bash ops/deploy-site.sh --dry-run    # build and show what would change
#   bash ops/deploy-site.sh --rollback   # back to the previous release
#
# Needs root on the box: /srv/motres/site is root-owned. Set SITE_SSH to the
# ssh target that has it.
#
# This deploys the SITE only. The shop service is a separate unit with its own
# nginx location; see shop-service/README.md.

set -euo pipefail

SITE_SSH="${SITE_SSH:-root@176.9.84.229}"
REMOTE_ROOT="${REMOTE_ROOT:-/srv/motres/site}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$HERE"

mode="deploy"
case "${1:-}" in
  --dry-run)  mode="dry" ;;
  --rollback) mode="rollback" ;;
  "")         ;;
  *) echo "unknown argument: $1" >&2; exit 2 ;;
esac

run_remote() { ssh -o BatchMode=yes "$SITE_SSH" "$@"; }

if [ "$mode" = "rollback" ]; then
  echo "Releases on the box, newest last:"
  run_remote "ls -1 $REMOTE_ROOT/releases | sort"
  echo
  echo "Current: $(run_remote "readlink $REMOTE_ROOT/current")"
  echo
  read -r -p "Roll back to which release? " target
  [ -n "$target" ] || { echo "nothing chosen"; exit 1; }
  run_remote "test -d $REMOTE_ROOT/releases/$target"
  run_remote "ln -sfn $REMOTE_ROOT/releases/$target $REMOTE_ROOT/current"
  echo "current -> $(run_remote "readlink $REMOTE_ROOT/current")"
  exit 0
fi

# --- 1. build ---------------------------------------------------------------
# No shop environment here on purpose: `next build` does not read
# .env.development, so a production build has the cart switched off unless
# NEXT_PUBLIC_SHOP_ONLINE is exported deliberately.
echo "==> building"
npm run build >/dev/null
test -f out/index.html || { echo "out/index.html missing — the build produced nothing"; exit 1; }
pages=$(find out -name index.html | wc -l)
echo "    $pages pages in out/"

# --- 2. name the release ----------------------------------------------------
sha=$(git rev-parse --short HEAD)
dirty=""
git diff --quiet HEAD -- src public next.config.ts 2>/dev/null || dirty="-dirty"
release="${sha}${dirty}-$(date +%Y%m%d-%H%M)"
echo "==> release $release"
if [ -n "$dirty" ]; then
  echo "    WARNING: the working tree differs from HEAD. The release name says so,"
  echo "    but what is deployed is not any commit anybody can check out."
fi

# --- 3. upload --------------------------------------------------------------
# To a NEW directory, never over the live one: a half-finished upload into the
# directory nginx is reading from is a half-broken site.
#
# tar over ssh rather than rsync: this is run from a Windows workstation,
# where Git Bash has tar and ssh but no rsync. One stream, one extraction, no
# second tool to install on every machine that might deploy.
if [ "$mode" = "dry" ]; then
  echo "==> dry run: $(du -sh out | cut -f1) would go to $REMOTE_ROOT/releases/$release/"
  echo "    current would move from $(run_remote "readlink $REMOTE_ROOT/current")"
  exit 0
fi

echo "==> uploading $(du -sh out | cut -f1)"
tar -cz -C out . | run_remote \
  "mkdir -p $REMOTE_ROOT/releases/$release && tar -xz -C $REMOTE_ROOT/releases/$release"

remote_pages=$(run_remote "find $REMOTE_ROOT/releases/$release -name index.html | wc -l")
echo "    $remote_pages pages landed"
[ "$remote_pages" = "$pages" ] || {
  echo "    the box has $remote_pages pages, the build made $pages — NOT switching"
  exit 1
}

# --- 4. switch --------------------------------------------------------------
previous=$(run_remote "readlink $REMOTE_ROOT/current" || true)
run_remote "ln -sfn $REMOTE_ROOT/releases/$release $REMOTE_ROOT/current"
echo "==> current -> $(run_remote "readlink $REMOTE_ROOT/current")"
echo "    previous was $previous"

# --- 5. verify through real DNS, not through the box ------------------------
# Checking localhost on the server proves the files are there; checking the
# public name proves the site people actually reach has changed.
echo "==> verifying https://emotres.com"
fail=0
for path in / /shop/ /zh/ /delivery-returns/ /withdraw/ /zh/withdraw/ /faq/; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://emotres.com$path")
  printf '    %-24s %s\n' "$path" "$code"
  [ "$code" = "200" ] || fail=1
done
missing=$(curl -s -o /dev/null -w '%{http_code}' https://emotres.com/no-such-page/)
printf '    %-24s %s\n' "/no-such-page/" "$missing"
[ "$missing" = "404" ] || fail=1

if [ "$fail" != "0" ]; then
  echo
  echo "SOMETHING IS WRONG. Roll back with:  bash ops/deploy-site.sh --rollback"
  echo "and choose $(basename "$previous")"
  exit 1
fi
echo "==> deployed"
