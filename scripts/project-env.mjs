import { config } from 'dotenv';

// A shell-wide Gateway key may belong to another project. Keep all other env precedence intact.
const { parsed } = config({ quiet: true });
if (process.env.NODE_ENV !== 'production' && parsed?.AI_GATEWAY_API_KEY !== undefined) {
	process.env.AI_GATEWAY_API_KEY = parsed.AI_GATEWAY_API_KEY;
}
