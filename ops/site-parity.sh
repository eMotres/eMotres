#!/bin/bash
# Parity check for moving emotres.com off Firebase Hosting onto the EU server.
#
# Compares live Firebase (the reference) with the new nginx for every page of
# the build, every redirect in firebase.json, the trailing-slash and cleanUrls
# behaviour, the service files and the 404 path. For each URL it compares the
# status code, the Location header, Cache-Control and a hash of the body.
#
# The body hash is taken after stripping every reference to Next build output:
# those file names carry a build hash, so two builds of identical source would
# otherwise differ on every page.
#
# Run it on the server, where both sides are reachable.
REF="https://emotres.com"
NEW="http://127.0.0.1:8099"
ROOT=/srv/motres/site/current
diffs=0; checked=0

norm_sha() {
  sed -e 's@/_next/[^"]*@/_next/X@g' -e 's@"buildId":"[^"]*"@"buildId":"BID"@g' "$1" | sha256sum | cut -c1-16
}

probe() { # $1=base $2=path $3=host header
  local hdr=/tmp/h.$$ body=/tmp/b.$$
  if [ -n "$3" ]; then
    curl -sS -o $body -D $hdr --max-time 25 -H "Host: $3" "$1$2" 2>/dev/null
  else
    curl -sS -o $body -D $hdr --max-time 25 "$1$2" 2>/dev/null
  fi
  local code=$(awk 'NR==1{print $2}' $hdr)
  local loc=$(grep -i '^location:' $hdr | tail -1 | sed -e 's/^[Ll]ocation: *//' -e 's/\r//' -e 's#^https\?://[^/]*##')
  local cc=$(grep -i '^cache-control:' $hdr | tail -1 | sed -e 's/^[Cc]ache-[Cc]ontrol: *//' -e 's/\r//')
  echo "$code|$loc|$cc|$(norm_sha $body)"
}

check() { # $1=path $2=full|code
  local path="$1" mode="$2"
  checked=$((checked+1))
  local a=$(probe "$REF" "$path")
  local b=$(probe "$NEW" "$path" emotres.com)
  local ac bc al bl acc bcc ash bsh bad=""
  ac=$(echo "$a"|cut -d'|' -f1); bc=$(echo "$b"|cut -d'|' -f1)
  al=$(echo "$a"|cut -d'|' -f2); bl=$(echo "$b"|cut -d'|' -f2)
  acc=$(echo "$a"|cut -d'|' -f3); bcc=$(echo "$b"|cut -d'|' -f3)
  ash=$(echo "$a"|cut -d'|' -f4); bsh=$(echo "$b"|cut -d'|' -f4)
  [ "$ac"  != "$bc"  ] && bad="$bad status:$ac/$bc"
  [ "$al"  != "$bl"  ] && bad="$bad location:$al/$bl"
  [ "$acc" != "$bcc" ] && bad="$bad cache:[$acc]/[$bcc]"
  [ "$mode" = "full" ] && [ "$ac" = "200" ] && [ "$bc" = "200" ] && [ "$ash" != "$bsh" ] && bad="$bad BODY"
  if [ -n "$bad" ]; then echo "DIFF $path:$bad"; diffs=$((diffs+1)); fi
}

cd $ROOT
for f in $(find . -name index.html | sed -e 's#^\./##' -e 's#index\.html$##' | sort); do check "/$f" full; done
check "/" full
for p in /api /api/health /service /service/ /services /services/ /contacts /contacts/ \
         /contact /contact/ /motors /motors/ /product-category/aviation /product-category/aviation/ \
         /product/ciano-40_12 /product/ciano-40_12/ /product/ciano-150_30 /product/ciano-150_30/ \
         /term-conditions /term-conditions/ /cart /cart/ /checkout /checkout/ /my-account /my-account/ \
         /shop /zh /faq /shop/index.html /zh/shop/ciano-40-12 \
         /robots.txt /sitemap.xml /favicon.ico /googled61e57a98afde1a1.html /nonexistent-page-xyz/ /_next/; do
  check "$p" code
done
echo
echo "TOTAL: $checked checked, $diffs differing"
echo
echo "Known and accepted differences (2026-12-17):"
echo "  * /shop /zh /faq and other slash-less paths: our 301 carries"
echo "    Cache-Control: max-age=3600, Firebase sends none. Harmless for a"
echo "    permanent redirect, and it stops browsers caching it forever."
echo "  * /googled61e57a98afde1a1.html: we answer 200, Firebase 301s to the"
echo "    clean URL. Deliberate, see the snippet."
echo "  * BODY on every page while the site deploy lags the repository."
