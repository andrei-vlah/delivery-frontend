# Delivery frontend

Use Node.js 22.12+ and npm.

1. Run `npm ci`.
2. To use a local API, copy `.env.example` to `.env.local` and set
   `VITE_API_BASE_URL` to its URL including `/api/v1`. The default connects
   to the production API. Vite exposes this value to browsers.
3. Run `npm run dev` and open http://localhost:5173.

Run `npm run typecheck` and `npm run build` to verify changes.

For Cloudflare Pages, connect GitHub branch `main`, use `npm run build`
and publish `dist`. The included `_redirects` file routes deep links to React Router.
