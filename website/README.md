# @unom/website

The unom.io marketing site. TanStack Start + Bun, deployed to home-main-2.

## Development

```sh
bun install
bun run dev
```

Visit <http://localhost:3000>.

## Legal pages

`/legal/imprint`, `/legal/privacy` and `/legal/terms` (English under `/en/`)
render the CMS pages `legal/imprint`, `legal/privacy` and `legal/terms` of the
`unom` tenant. A page without English text shows the German text under a line
that says so. The footer adds the terms link once `legal/terms` exists.

**Chapter anchors.** End a heading with `{#id}` to give it a fixed id:
`15. unom account {#account}` renders as `<h2 id="account">15. unom account</h2>`,
and `unom.io/en/legal/privacy#account` jumps there. Use lowercase letters,
digits and hyphens, and the same id in German and English. A heading without
a marker gets no id.

## Contact form

`/contact` (`/en/contact`) mails one message to `CONTACT_TO` through SMTP. It checks
Cloudflare Turnstile (loaded only once a visitor focuses a field), drops a filled
honeypot silently, and allows 5 messages per client IP and hour in memory. Nothing is
stored. The form is offered only when the first three variables below are set; without
them the page shows the email address and the endpoint answers 503. The server logs
the missing names once at startup.

| Variable | Purpose |
| -------- | ------- |
| `CONTACT_SMTP_URL` | Required. Mail transport as `smtp://` or `smtps://` URL |
| `CONTACT_TURNSTILE_SITE_KEY` | Required. Turnstile site key, sent to the browser |
| `CONTACT_TURNSTILE_SECRET_KEY` | Required. Turnstile secret key, used for siteverify |
| `CONTACT_TO` | Recipient, default `enrico.buehler@unom.io` |
| `CONTACT_MAIL_FROM` | Sender address, default `no-reply@unom.io` |

On the host, put them in `.env` next to the compose file. The app sets no CSP; if the
proxy adds one, `https://challenges.cloudflare.com` must be allowed for scripts and frames.
For a local try-out, run Mailpit (`docker run -p 1025:1025 -p 8025:8025 axllent/mailpit`)
with `CONTACT_SMTP_URL=smtp://127.0.0.1:1025` and Cloudflare's test keys
`1x00000000000000000000AA` / `1x0000000000000000000000000000000AA`.

## Analytics

The site serves its own copy of the Plausible script, `scripts/plausible/plausible.js`,
which is Plausible's script without its read of `localStorage.plausible_ignore`. Nothing
else changes: same endpoint, same events. `upstream.js` beside it is Plausible's file as
fetched, never served; the copy's first line names its URL, fetch date and hash.

After upgrading Plausible on analytics.unom.io, refresh both and commit them:

```sh
bun scripts/plausible/refresh.ts
```

The script stops without writing anything if the read is not there exactly once, or if
any other storage access is left. Exclude our own visits with an IP rule in Plausible.

## Production

The repo is built into a container image (`git.unom.io/unom/website`) by Gitea
Actions on push to `main`, then deployed via SSH to `home-main-2`. The
container listens on port 3000 inside the network and is exposed on host port
3200, which Caddy on `home-reverse-proxy-1` reverse-proxies for unom.io and
www.unom.io.

Run the production image locally:

```sh
docker compose -f compose.production.yml pull
docker compose -f compose.production.yml up -d
```

## Required CI secrets

Set on the `unom/website` repo in Gitea Actions:

| Secret | Purpose |
| ------ | ------- |
| `REGISTRY_USER` / `REGISTRY_TOKEN` | Push to `git.unom.io` container registry |
| `DEPLOY_HOST` / `DEPLOY_USER` / `DEPLOY_PORT` / `DEPLOY_SSH_KEY` | SSH target on home-main-2 (private key matching the `unom-ci-deploy` authorized key) |
