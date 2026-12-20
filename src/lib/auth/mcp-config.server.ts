import { BETTER_AUTH_URL } from '$app/env/private';

export const MCP_PROGRESS_SCOPE = 'progress:read';
export const mcpResource = BETTER_AUTH_URL ? new URL('/mcp', BETTER_AUTH_URL).href : undefined;
