# PocketWeb

Pocket Radio as an installable, offline-first web app. Lives in the `PocketWeb/` folder of its monorepo; run all commands from that folder.

## Develop

```sh
bun install
bun run dev      # http://localhost:5173
bun test
bun run build    # outputs to dist/
bun run preview  # serve the production build
```

## Requirements

- **Web Bluetooth** requires a secure context: HTTPS or `localhost`. It does not work on plain HTTP or iOS Safari.
- The PWA installs and works fully offline once loaded; the radio connection itself obviously needs the hardware within Bluetooth range.

## Deploy

Serve `dist/` over HTTPS. The build is a static site; `base: './'` in `vite.config.ts` keeps it working from a subpath, which is handy inside a monorepo deploy. Any static host works (nginx, Caddy, GitHub Pages, Netlify, Cloudflare Pages) as long as the HTTPS requirement above is met and `sw.js` is served with a non-stale `Cache-Control`.

## Hardware

See `port/` for the original single-file reference implementation and the BLE contract. Pair with a `POCKETRADIO*-named device; a Demo button works without hardware.
