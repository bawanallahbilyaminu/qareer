# The Qareer website

The page at qareer.halalnumeriq.com.ng. Plain HTML and CSS in `public/`: no build step and no cookies. Two scripts count visits, as the page and `docs/privacy.md` say: `public/visits.js` with our own Umami, for the board of all our sites, and `public/views.js` for this page's full report at bgod.dev/admin/analytics (its code and notes are in the bgod-dev repository, `docs/ANALYTICS.md`). Change those words before counting anything more. The app counts phones separately, through bgod.dev: see "Counting phones" in `docs/privacy.md`.

- The Download buttons use `releases/latest/download/Qareer.apk` and `Qareer-arm64.apk`, so every GitHub release must attach files with exactly those names and must not be a pre-release. The page then needs no change for a new version. Update the file size in `index.html` if it changes a lot.
- What the page says about the app comes from `README.md` and `docs/`. Change both together.
- The screens are the app's real code with made-up people and jobs: run `tools/screens.js`, then `tools/pictures.py`. `tools/share.html` is the source of `img/share.png`.
- Search metadata, Open Graph/Twitter tags, and `application/ld+json` structured data (`Organization`, `WebSite`, `MobileApplication`, and `FAQPage`) live in `public/index.html`, with `public/sitemap.xml` and `public/robots.txt`. Update `<lastmod>` in `sitemap.xml` when updating the site. `softwareVersion` is left out on purpose, so a release needs no page change.

## Publish

On the server, `/opt/qareer-site` holds `deploy/compose.yaml`, `deploy/nginx.conf`, `.env` with `QAREER_SITE_PORT=<port>`, and the page in `site/`. CloudPanel's reverse proxy sends the domain to that port and handles HTTPS. From this repository on the laptop:

When a change needs a new `deploy/nginx.conf`, put that in place first and reload nginx: the old page works with the new policy, but the counting is blocked under the old one.

```
rsync -avn --delete site/public/ vps:/opt/qareer-site/site/   # lists what would change
rsync -av  --delete site/public/ vps:/opt/qareer-site/site/
```
