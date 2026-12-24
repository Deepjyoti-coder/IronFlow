# IRONFLOW — Gym Growth OS

This archive contains the deployed source code, including Day, Dark and Night themes.
The repository uses TypeScript, React/Vinext, Tailwind-compatible CSS, Cloudflare Workers,
D1 (SQLite) and Drizzle ORM.

## Important source files
- app/page.tsx — admin and member interfaces, theme selector, charts and forms.
- app/globals.css — design system and three color palettes.
- app/api/gym/route.ts — authenticated server API, role checks and data mutations.
- app/chatgpt-auth.ts — hosted ChatGPT identity helpers.
- lib/gym.ts — domain models, demo seed data and retention rules.
- lib/qr.ts — offline QR generator for equipment.
- db/schema.ts and drizzle/ — database schema and initial migration.
- .openai/hosting.json — deployment manifest; identifies the existing private Site.

## Local development
Use Node.js 22.13+ and a terminal in the extracted IRONFLOW directory.

1. Install dependencies:
   npm ci
2. Build:
   npm run build
3. Initialize the separate local database (only once):
   node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_lying_raider.sql
4. Start the dev server:
   npm run dev
5. Open the URL printed by the server, typically http://localhost:5173/.
   The portable development profile provides a local mock sign-in; use the
   sign-in link or /signin-with-chatgpt?return_to=/ when prompted.

The existing private hosted Site uses Sites authentication and provisioned D1.
Local mock identity is for development only and does not grant access to the hosted Site.
For independent production hosting, configure your own database binding and replace
the platform-specific identity integration with a secure production identity provider.
Do not reuse the existing Site project ID if publishing a separate project.

No private member records, API keys, local database, node_modules, Git history
or runtime credentials are included. The ZIP contains source files, migrations
and lockfile; sample data in lib/gym.ts is fictional.

See README.md for further runtime and deployment information.
