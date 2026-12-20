export * from './schema/mcp-oauth';
import * as mcpOAuthSchema from './schema/mcp-oauth';
export * from './schema/auth';
export * from './schema/app';
export * from './schema/content';
export * from './schema/ops';
export * from './schema/memory';
export * from './schema/ap-art-history';
export * from './schema/feedback-analytics';

import {
	authAccounts,
	authAccountsRelations,
	authRateLimits,
	authSessions,
	authSessionsRelations,
	authSubscriptions,
	authUsers,
	authUsersRelations,
	authVerifications
} from './schema/auth';

export const betterAuthSchema = {
	...mcpOAuthSchema,
	authUsers,
	authSessions,
	authAccounts,
	authVerifications,
	authSubscriptions,
	rateLimit: authRateLimits,
	authUsersRelations,
	authSessionsRelations,
	authAccountsRelations
};
