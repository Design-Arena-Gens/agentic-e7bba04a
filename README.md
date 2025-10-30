## Klaviyo Flow Orchestrator

Configure, preview, and launch automated Klaviyo email sequences directly from a streamlined Next.js dashboard. The app collects flow metadata, touchpoint content, and sending delays, then pushes the configuration into Klaviyo via their public API.

### Features

- Multi-touch email sequence builder with live previews
- Support for manual or segment-triggered flows
- Dry-run mode to validate payloads without hitting the API
- Secure serverless API route that posts to Klaviyo using your private key

### Getting Started

1. Install dependencies (already handled if you used the Codex CLI bootstrap):

   ```bash
   npm install
   ```

2. Copy the environment template and add your private key from Klaviyo (requires `Flows: Write` scope):

   ```bash
   cp .env.local.example .env.local
   # then edit .env.local
   ```

3. Run the local dev server:

   ```bash
   npm run dev
   ```

4. Navigate to [http://localhost:3000](http://localhost:3000) and craft your sequence.

### Production Deployment

The project is optimized for Vercel:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-e7bba04a
```

Ensure `KLAVIYO_API_KEY` is configured as an environment variable within the Vercel project before deploying.

### Notes

- Klaviyo API endpoints evolve quickly; set the `revision` header if you adjust versions.
- API failures will surface inside the dashboard response panel for rapid troubleshooting.
