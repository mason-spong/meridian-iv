# Stage the public site privately

The release ZIPs are self-contained review copies. Keep them intact. The separate staging command converts the verified Web ZIP into two small documents for Caddy and a static asset folder for Cloudflare Pages. It never uploads anything, touches DNS or writes to a live server. Keep the output outside any automatically synced site.

## Build

First [reproduce the release](REBUILD.md) or place its five verified files and SHA256SUMS in dist. Run this from the deployment tools checkout with an empty output directory. Substitute the intended repository, release tag and HTTPS CDN origin.

```sh
python3 tools/stage_web.py --repo OWNER/REPO --tag v0.1.0-review \
  --cdn https://assets.example.com --check-draft --output dist/launch
(cd dist/launch && shasum -a 256 -c SHA256SUMS)
```

The default canonical address uses the CDN host without the assets prefix and the path /projects/meridian/. Supply `--site https://example.org/projects/meridian/` to override it.

The optional read-only draft check uses the GitHub CLI to require a private repository and a draft pinned to a commit. It compares every release digest and checks each linked guide file against Git at that commit. Without the flag the offline check uses the local HEAD tree. GitHub release and source links are versioned to keep the print set, guide and viewer together. The download links will not work for public visitors until that tag and release are published in a public repository.

| Output | Responsibility |
| --- | --- |
| origin/projects/meridian/ | HTML for the simulator and build guide |
| meridian.caddy | Revalidate these documents with ETags. Keep the existing static compression and headers. |
| cdn/ | Only drawing, JavaScript, model data, layer data and embedded imagery, plus Pages configuration |
| GitHub release | Print bundle, assembly, offline demo and full workshop |
| GitHub tag | Reproducible source, individual projects, conversation excerpts, reference material and reports |

Only content-hashed assets receive one-year immutable caching. The viewer checks the script with SHA-384 integrity. The decoder needs the encoded binary bytes intact. Do not configure automatic gzip decoding for model files. The builder splits oversized startup sections and verifies byte-for-byte reconstruction. Layers stay on demand.

## Local test

Use the same command with a new output directory named dist/local and `--cdn http://127.0.0.1:18963`. Omit the draft flag to test offline with a local clone. Put the following Caddyfile in dist/local alongside meridian.caddy.

```caddy
{
    admin off
    persist_config off
    auto_https off
}
http://127.0.0.1:18962 {
    bind 127.0.0.1
    root * ./origin
    import meridian.caddy
    encode zstd gzip
    file_server
}
```

Use a separate tool directory to avoid changing any parent npm project. The following commands assume Caddy and Chrome are installed. Set CHROME_BIN to the full Chrome executable path, or install Chromium using the local Playwright CLI.

```sh
mkdir -p dist/test-tools
npm install --prefix "$PWD/dist/test-tools" wrangler@4.112.0 playwright@1.62.1
# Run each of the next three commands in its own terminal from the repo root.
(cd dist/local && caddy run --config Caddyfile)
(cd dist/local && ../test-tools/node_modules/.bin/wrangler pages dev cdn --local --ip 127.0.0.1 --port 18963 --inspector-port 18965 --compatibility-date=2026-01-01)
NODE_PATH="$PWD/dist/test-tools/node_modules" node tools/check_web.cjs
```

The test checks every CDN object by hash, cross-origin headers, conditional HTML requests, real browser cache reuse, a simulated crank and plate step, guide images, and access to the last menu item on a narrow phone. It inspects the GitHub links without following them. Cache retention varies by browser and available storage.

## Launch only after review

1. Complete [release review](REVIEW.md), including permissions. Keep the unprinted warning. Make the repository and matching release public only after explicit approval. If the release tag changes, regenerate the staging output. Check the release downloads and individual 3MF links signed out.
2. Upload **only cdn/** as a [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) project. Uploading creates a publicly reachable site. Do not use a remote preview for private review. For subsequent deployments retain prior hashed assets needed by open tabs and rollback builds.
3. Associate the chosen [custom subdomain](https://developers.cloudflare.com/pages/configuration/custom-domains/) with the Pages project before adding its CNAME at the existing DNS provider. Leave the apex domain alone. Verify HTTPS and the [header rules](https://developers.cloudflare.com/pages/configuration/headers/) against real responses, including cross-origin access, script integrity, binary checksums and a missing asset returning 404.
4. Add the directive from meridian.caddy inside the existing Caddy site block and validate before reloading. Copy only the origin/projects/meridian directory to the matching site path. Add the homepage link last, after a signed-out browser test of the live page. Keep previous HTML and assets for rollback.
