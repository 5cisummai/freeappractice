# Free AP Practice plugin

The plugin source is in `free-ap-practice/`. It points to the production SvelteKit deployment. OAuth discovery uses the configured `BETTER_AUTH_URL` origin and the MCP audience is the same origin with `/mcp` appended. For a test deployment, use a copy of the package and update all three URLs in `mcp.json` to match the test origin.

1. Review and apply the generated Drizzle migration to the intended database before deploying this change. Better Auth initializes the OAuth resource from these tables when it starts.
2. Deploy with the canonical HTTPS `BETTER_AUTH_URL`. Confirm that `/.well-known/oauth-protected-resource/mcp` advertises the exact deployed MCP URL and that `/.well-known/oauth-authorization-server/api/auth` advertises S256 and CIMD.
3. Add a development connection in ChatGPT using the deployed HTTPS endpoint. Sign in with a verified Free AP Practice account that has finished onboarding. Test both consent choices. Repeat with two accounts and different progress to confirm isolation.
4. Use a reviewer account with AP Biology and AP Calculus AB attempts and no AP Art History attempts. Run the package’s review cases, then record sign-in, consent, and a successful progress call. Demo prompts are in the package.
5. Before public submission, confirm the verified publisher, countries, commerce declaration, and policy coverage for the ChatGPT integration. Verify the listing and support URLs, add the hosted demo, and supply reviewer access through the portal. Keep reviewer details out of the ZIP.

Create a draft archive from this directory with:

```sh
zip -r free-ap-practice-draft.zip free-ap-practice
```
