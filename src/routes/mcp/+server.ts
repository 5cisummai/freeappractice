import { requireMcpAuth } from '@better-auth/mcp';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getAgeConfirmedAt } from '#lib/dickie/personalization/profile.server.js';
import { MCP_PROGRESS_SCOPE, mcpResource } from '#lib/auth/mcp-config.server.js';
import { auth } from '#lib/auth/server.js';
import { getCourseNames } from '#lib/catalog/courses.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { authUsers } from '#lib/server/neon/schema.js';
import { getUserProgress } from '#lib/users/model.server.js';
import type { RequestHandler } from './$types';

const handler = createMcpHandler(
	({ authInfo }) => {
		const userId = authInfo?.extra?.userId;
		if (typeof userId !== 'string' || !userId) throw new Error('Missing MCP subject');
		const server = new McpServer({ name: 'free-ap-practice', version: '0.1.0' });
		server.registerTool(
			'get_my_ap_progress',
			{
				title: 'Get my AP practice progress',
				description:
					'Read your multiple-choice practice totals by unit for one AP course. Use the full course name, such as AP Biology.',
				inputSchema: z.object({ course: z.enum(getCourseNames()) }).strict(),
				annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
				_meta: {
					securitySchemes: [{ type: 'oauth2', scopes: [MCP_PROGRESS_SCOPE] }]
				}
			},
			async ({ course }) => {
				const [accounts, ageConfirmed] = await Promise.all([
					getNeonDatabase()
						.select({
							emailVerified: authUsers.emailVerified,
							banned: authUsers.banned,
							banExpires: authUsers.banExpires
						})
						.from(authUsers)
						.where(eq(authUsers.id, userId))
						.limit(1),
					getAgeConfirmedAt(userId)
				]);
				const account = accounts[0];
				if (
					!ageConfirmed ||
					!account?.emailVerified ||
					(account.banned && (!account.banExpires || account.banExpires > new Date()))
				) {
					return {
						isError: true,
						content: [
							{
								type: 'text',
								text: 'Open Free AP Practice to check your account eligibility before sharing progress.'
							}
						]
					};
				}

				const units = (await getUserProgress(userId))
					.filter((entry) => entry.course === course && entry.totalAttempts > 0)
					.map(({ unit, totalAttempts, correctAttempts }) => ({
						unit,
						totalAttempts,
						correctAttempts
					}));
				const progress = { course, units };
				return {
					content: [{ type: 'text', text: JSON.stringify(progress) }],
					structuredContent: progress
				};
			}
		);
		return server;
	},
	{ legacy: 'stateless' }
);

const serve =
	mcpResource &&
	requireMcpAuth(
		auth,
		async (request, { sub, client_id }) => {
			if (typeof sub !== 'string' || !sub) return new Response(null, { status: 403 });
			return handler.fetch(request, {
				authInfo: {
					token: request.headers.get('authorization')?.split(' ')[1] ?? '',
					clientId: typeof client_id === 'string' ? client_id : '',
					scopes: [MCP_PROGRESS_SCOPE],
					extra: { userId: sub }
				}
			});
		},
		{ resource: mcpResource, requiredScopes: [MCP_PROGRESS_SCOPE] }
	);

export const POST: RequestHandler = async ({ request }) => {
	if (!serve) return new Response(null, { status: 503 });
	if (
		request.headers.has('origin') &&
		request.headers.get('origin') !== new URL(mcpResource!).origin
	) {
		return new Response(null, { status: 403 });
	}
	const response = await serve(request);
	const headers = new Headers(response.headers);
	headers.set('Cache-Control', 'no-store');
	return new Response(response.body, { status: response.status, headers });
};
