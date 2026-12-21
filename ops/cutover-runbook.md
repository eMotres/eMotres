# emotres.com cutover runbook

Written 2026-12-17, while the live site was still on Firebase Hosting. It
records what is already done, the two records that move the site, how to prove
the move worked, and how to undo it.

## Where things stand before the cutover

* **DNS authority is Cloudflare.** The registry was redelegated on 2026-12-17
  from `freedns1..4.neoserv.si` to `aarav.ns.cloudflare.com` and
  `candy.ns.cloudflare.com`. The registrar of record is Gransy, but the domain
  is managed through neoserv: `moj.neoserv.si` -> Domene -> emotres.com -> DNS
  -> DNS strezniki.
* **Nothing points at the new server yet.** The apex still resolves to
  `199.36.158.100` (Firebase) and `www` is still a CNAME to the Firebase site.
  Every record is DNS-only (grey cloud); see `dns-emotres.com-2026-12-17.txt`
  for the full snapshot taken before any of this started.
* **The site is already being served from the EU box**, from
  `/srv/motres/site/current`, deployed with `deploy-site.sh`. It is reachable
  for review at `https://eu1.emotres.com`, which is marked `noindex` and
  serves its own `robots.txt` with `Disallow: /`.
* **The certificate exists.** `emotres.com` + `www.emotres.com`, Let's Encrypt
  via DNS-01 against Cloudflare, expires 2027-03-17, renews from
  `/etc/motres/cloudflare.ini`.
* **The old proxy is gone.** Until December 2026 `sites-available/motres`
  proxied the emotres.com apex to the application on `127.0.0.1:8080`. That
  block would have answered emotres.com with AeroStator the moment DNS
  arrived. It now serves the static site instead. Its `upstream motres_stack`
  block must stay: `sites-enabled/aerostator` proxies to it, so deleting it
  takes aerostator.com down.
* **It was all tested before any DNS change**, by forcing the name to the new
  address rather than moving it:

  ```
  R="--resolve emotres.com:443:176.9.84.229 --resolve www.emotres.com:443:176.9.84.229"
  curl -sSI $R https://emotres.com/
  ```

  Results: apex 200 serving the site (not the application), `www` 301 to the
  apex with the path preserved, http 301 to https, `/motors` 301 to `/shop/`,
  unknown paths 404, HSTS present on page responses.
* **Parity with Firebase** is checked by `site-parity.sh`: 92 checks. The only
  non-body differences are the five documented in `emotres-site-snippet.nginx.conf`.
* **An external check runs every 5 minutes** from GitHub
  (`.github/workflows/uptime-emotres.yml`). It fails not only when the site is
  down but when it answers with the application or loses its redirects.

## The cutover: two records, nothing else

In the Cloudflare dashboard for emotres.com, both DNS-only:

| Record | From | To |
|---|---|---|
| `A emotres.com` | `199.36.158.100` | `176.9.84.229` |
| `www.emotres.com` | `CNAME emotres-35963423-468eb.web.app` | `A 176.9.84.229` |

TTL on both is Auto (300 s), so the change — and the rollback — spread in
about five minutes.

**Do not delete the `hosting-site=emotres-35963423-468eb` TXT record.** It is
what keeps the Firebase project able to serve the domain, and therefore what
makes the rollback a single DNS edit instead of a re-onboarding.

## Verify, right after the change

```
curl -sSI https://emotres.com/            # 200, our title, HSTS
curl -sSI https://www.emotres.com/        # 301 to https://emotres.com/
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://emotres.com/motors
curl -sS https://emotres.com/ | grep -c 'From idea to product'   # must print 0
```

The last one is the important one: `0` means the apex is serving the site. Any
other number means the old application block came back.

Then watch the GitHub check for two cycles (10 minutes).

## Rollback

Put the two records back as they were. Firebase has not been touched: the
project still holds the last deploy and the domain is still attached, so it
starts answering again as soon as the records propagate — about five minutes.

Rolling back the release on the EU box is a separate, unrelated move:

```
ssh root@176.9.84.229 'ln -sfn /srv/motres/site/releases/<older> /srv/motres/site/current'
```

## Must not change

* `MX`, `SPF`, `DKIM`, `DMARC` — the mail of the whole company. The DKIM key
  is 408 characters and Cloudflare stores it as two strings; served over DNS a
  resolver joins them back into exactly the value neoserv used to serve. This
  was verified byte for byte before the redelegation.
* The `erp-eu` and `eu1` A records. The Cloudflare scan missed both when the
  zone was imported and they were added by hand; without `erp-eu` the ERP goes
  dark.
* aerostator.com stays DNS-only. The free Cloudflare proxy cuts a request at
  100 s and a diameter-200 PWM transient runs 93 minutes.
