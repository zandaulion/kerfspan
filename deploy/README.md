# Deployment and access boundary

This is the production layout: two rootless Podman containers managed by
systemd (Quadlet), behind Caddy. For a simpler start, see the Quick start in the
[main README](../README.md#quick-start), which uses `compose.yaml`.

Express serves the PWA and invite API from container port 3000 and proxies
photograph conversion to the unexposed analysis container. The web Quadlet is
published only on `127.0.0.1:8101`. Caddy is the sole origin; in the example
setup, an outbound Cloudflare Tunnel reaches a separate loopback-only Caddy
listener for `kerfspan.example.com`. The containers and their data volume keep
their original `stencil-cnc` names so existing installations upgrade in place.

The maintained deployment uses `https://kerfspan.com` as `PUBLIC_BASE_URL` and
retains `kerfloom.zandaulion.com` as a second Tunnel ingress to the same Caddy
listener. Keep the canonical hostname in `PUBLIC_BASE_URL` so newly generated
admin invitations use it. The app shell also names it as its canonical address, so search
engines index `kerfspan.com` rather than the alias. Additional aliases do not share browser cookies or
offline storage; each hostname must be linked as a device independently.

## First installation

1. Run `./deploy.sh` once. It creates
   `~/.config/kerfloom/kerfloom.env` with mode 0600 and stops. (An existing
   `~/.config/stencil-cnc/stencil-cnc.env` from an older installation is used
   instead if present.)
2. Generate an admin secret with `openssl rand -hex 32`, put it in that file as
   `ADMIN_TOKEN`, then copy the same value to a root-owned Caddy environment
   file as `STENCIL_CNC_ADMIN_TOKEN`. Do not put either secret in this repo.
3. Install `deploy/Caddyfile.snippet` into the current Caddy configuration.
   The public block uses port 8017 by default; choose a free, SELinux-labelled
   HTTP port if 8017 is already allocated and set `STENCIL_CNC_CADDY_PORT` for
   Caddy.
4. Point your hostname at that listener: for example, a Cloudflare Tunnel
   ingress mapping `kerfspan.example.com` to `http://127.0.0.1:8017` (or the
   selected Caddy port). A tunnel is outbound; do not publish 8101 in the
   firewall.
   Set `PUBLIC_BASE_URL=https://kerfspan.example.com` in the application env.
5. Validate and reload Caddy, then run `./deploy.sh` again. It runs the test
   suite, builds the image, installs the user Quadlet, restarts it, and waits
   for `/api/health`.

If the user service must survive logout, enable lingering for the deployment
account once (`loginctl enable-linger <deployment-user>`).

## Project-share storage

Private project links store encrypted bundle files in the web container's
existing `/data` volume. Set `SHARE_ENCRYPTION_KEY` to a stable value generated
with `openssl rand -hex 32` when sharing should survive an `ADMIN_TOKEN`
rotation. When it is blank or omitted, a domain-separated key is derived from
`ADMIN_TOKEN`; changing that token then makes earlier bundles unreadable.

`SHARE_MAX_BYTES` limits one complete package, while
`SHARE_OWNER_MAX_BYTES` and `SHARE_OWNER_MAX_ACTIVE` bound storage per sharing
device. Expired package files are removed during later share operations and
revoked packages are removed immediately. Include the named Podman volume in
normal encrypted backups if active project links must survive host loss.

## Canonical project storage

Normal editing uses encrypted server state under `/data/projects`, immutable
source/export bytes under `/data/project-assets`, and metadata/references in
`/data/stencil-cnc.db`. `PROJECT_ENCRYPTION_KEY` should be a stable
32-byte hexadecimal secret generated with `openssl rand -hex 32`. If it is
blank, Kerfspan derives a separate domain key from `SHARE_ENCRYPTION_KEY` or
`ADMIN_TOKEN`. Rotating the active source key without re-encrypting stored
bundles makes those bundles unreadable.

`PROJECT_MAX_BYTES` limits one project state package,
`PROJECT_ASSET_MAX_BYTES` limits one immutable source/export asset, and
`PROJECT_WORKSPACE_MAX_BYTES` bounds their combined storage in one workspace. Browser IndexedDB is only
an offline cache and durable upload queue: a save is labelled "Saved to server"
only after the encrypted bundle and its matching SQLite revision are committed.

Back up the complete named volume and the active encryption key together. A
usable recovery test must restore the database and project files as one point
in time, start the service with the same key, and successfully download and
decrypt at least one project bundle. The current backup evidence, proposed
recovery objectives, cold-snapshot procedure, isolated verifier, and staged
key-rotation procedure are in [RESTORE.md](RESTORE.md).

## Invite console

`./admin.sh` covers every administration task from the host. Optionally, the
[pwa-invite-console](https://github.com/zandaulion/pwa-invite-console) gives the
same functions a web interface; it needs an entry like this in its
`apps.json`:

```json
{
  "id": "kerfloom",
  "name": "Kerfspan",
  "api": "/stencil-cnc",
  "push": false,
  "message": "Here is your access to Kerfspan.\\n\\nOpen the link:\\n{link}\\n\\nThe code is valid for {days} days and registers one device."
}
```

Redeploy the console after changing the JSON. Its page contains no credential.
The private Caddy handle injects `X-Admin-Token`; the application compares
it in constant time with `ADMIN_TOKEN` and fails closed when the secret is not
configured.

On the public listener, `/api/admin` and all children are answered with 404
before proxying. Both `X-Admin` and `X-Admin-Token` are stripped from every
other public request. These Caddy controls are defence in depth: the server
also returns 404 unless the secret matches.

## Device gate and PWA updates

Redeeming an invite sets a host-only `__Host-` cookie with `Secure`,
`HttpOnly`, `SameSite=Lax`, and a 400-day browser-compatible lifetime. The
token is random, stored only as a SHA-256 hash, and never returned in JSON or
made available to client JavaScript. Revoking a device invalidates it on its
next online request.

The public shell, CSS, manifest, icons, `app.js`, and pwa-kit bootstrap remain
reachable so a new device can display the invite gate. The server requires a
valid cookie for `/editor.js`, `/storage.js`, `/project-sync.js`, everything under `/core/`, and
everything under `/workers/`. Put every future operational module or WASM
worker under one of those protected prefixes.

There is an unavoidable offline boundary: once an authorised browser has
cached the editor and local projects, a server cannot erase or revoke those
bytes while that browser is disconnected. The network-first pwa-kit worker
enforces revocation on the next successful online check. This limitation is
shown in the bootstrap's offline behaviour and must not be described as remote
wipe.

The server derives `__BUILD_VERSION__` from the entire `web/` directory at
startup. A changed image therefore produces a changed worker without a manual
version bump. `sw.js` and the shell are served with revalidation/no-store
headers, `/bust` remains outside the worker, and protected modules are marked
private while still being explicitly cacheable by the service worker for
authorised offline use.
