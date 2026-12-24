import type { TutorProfileView } from '#lib/agent/personalization/types.js';
export const MEM0_EMBEDDING_MODEL = 'openai/text-embedding-3-small';
export const MEM0_LLM_MODEL = 'openai/gpt-6-luna';
import { neon } from '@neondatabase/serverless';
import { Memory as Mem0Memory } from 'mem0ai/oss';
import { createHmac } from 'node:crypto';
import {
	VERCEL_ENV,
	DATABASE_URL,
	AI_GATEWAY_BASE_URL as AI_GATEWAY_BASE_URL_OVERRIDE
} from '$app/env/private';

import {
	AI_GATEWAY_BASE_URL,
	isGatewayCredentialConfigured,
	requireGatewayCredential
} from '#lib/server/gateway-credentials.server.js';
import { getMem0UserId, getTutorProfileView } from '#lib/agent/personalization/profile.server.js';
import { installNeonHttpPGVector } from '#lib/agent/memory/neon-http-pgvector.server.js';

let memoryClient: Mem0Memory | null | undefined;
let clientCredential: string | undefined;
const MAX_TUTOR_MEMORY_EXCHANGE_CHARS = 8_000;
const TUTOR_MEMORY_DIMENSION = 1536;

const MEMORY_INSTRUCTIONS = [
	"Retain only learning-style preferences, stable study constraints, recurring misconceptions tied to learning, and explanation strategies that repeatedly helped, as well as facts that provide useful context about the student's abilities..",
	'Never retain identity, contact details, school or location, age, health or disability, family or financial information, credentials, unrelated conversation, active-question answers, or full transcripts.',
	'Be a bit more broad and accepting for what counts as something to be retained, because often, seemingly unrelated or vague information may still be useful.'
].join(' ');

export type TutorMemory = {
	id: string;
	text: string;
	createdAt: string | null;
};

function getTutorMemoryEnvironment(): 'development' | 'preview' | 'production' {
	return VERCEL_ENV === 'production'
		? 'production'
		: VERCEL_ENV === 'preview'
			? 'preview'
			: 'development';
}

/** Keep local, preview, and production memories isolated in Neon. */
function getTutorMemoryScope(): string {
	return `tutor:${getTutorMemoryEnvironment()}`;
}

function getTutorMemoryTable(): string {
	return `tutor_memory_${getTutorMemoryEnvironment()}`;
}

function getTutorMemoryFilters(userId: string): Record<string, string> {
	return { user_id: userId };
}

/** Opaque per-user token used by the UI instead of exposing Mem0's memory identifier. */
export async function getMemoryDisclosureDenial(userId: string) {
	const profile = await getTutorProfileView(userId);
	if (!profile.ageConfirmedAt) {
		return {
			error: 'Confirm that you are at least 13 to use Supporter tutor memory.',
			reason: 'age_unconfirmed'
		} as const;
	}
	return null;
}

export async function publicTutorMemory(userId: string, memory: TutorMemory) {
	return {
		id: await getTutorMemoryPublicId(userId, memory.id),
		text: memory.text,
		createdAt: memory.createdAt
	};
}

export async function getTutorMemoryPublicId(userId: string, memoryId: string): Promise<string> {
	const mem0UserId = await getMem0UserId(userId);
	return createHmac('sha256', mem0UserId).update(memoryId).digest('base64url');
}

export async function resolveTutorMemoryId(
	userId: string,
	publicId: string
): Promise<string | null> {
	const memories = await listTutorMemories(userId);
	for (const memory of memories) {
		if ((await getTutorMemoryPublicId(userId, memory.id)) === publicId) return memory.id;
	}
	return null;
}

function getMemoryClient(): Mem0Memory | null {
	const apiKey = isTutorMemoryConfigured() ? requireGatewayCredential() : undefined;
	if (memoryClient !== undefined && apiKey === clientCredential) return memoryClient;
	const databaseUrl = DATABASE_URL?.trim();
	if (apiKey) installNeonHttpPGVector();

	const gatewayBaseUrl = AI_GATEWAY_BASE_URL_OVERRIDE?.trim() || AI_GATEWAY_BASE_URL;
	memoryClient = apiKey
		? new Mem0Memory({
				disableHistory: true,
				customInstructions: MEMORY_INSTRUCTIONS,
				embedder: {
					provider: 'openai',
					config: {
						apiKey,
						model: MEM0_EMBEDDING_MODEL,
						embeddingDims: TUTOR_MEMORY_DIMENSION,
						baseURL: gatewayBaseUrl
					}
				},
				vectorStore: {
					provider: 'pgvector',
					config: {
						transport: 'neon-http',
						collectionName: getTutorMemoryTable(),
						dimension: TUTOR_MEMORY_DIMENSION,
						embeddingModelDims: TUTOR_MEMORY_DIMENSION,
						connectionString: databaseUrl!
					}
				},
				llm: {
					provider: 'openai',
					config: {
						apiKey,
						model: MEM0_LLM_MODEL,
						baseURL: gatewayBaseUrl
					}
				}
			})
		: null;
	clientCredential = apiKey;
	return memoryClient;
}

function getMemorySql() {
	const databaseUrl = DATABASE_URL?.trim();
	return databaseUrl ? neon(databaseUrl) : null;
}

export function isTutorMemoryConfigured(): boolean {
	return isGatewayCredentialConfigured() && Boolean(DATABASE_URL?.trim());
}

export async function isTutorMemoryAvailable(): Promise<boolean> {
	return isTutorMemoryConfigured();
}

function toTutorMemory(memory: {
	id?: unknown;
	memory?: unknown;
	createdAt?: unknown;
	metadata?: Record<string, unknown>;
}): TutorMemory | null {
	const text =
		typeof memory.memory === 'string'
			? memory.memory
			: typeof memory.metadata?.data === 'string'
				? memory.metadata.data
				: null;
	if (typeof memory.id !== 'string' || !text?.trim()) return null;
	const createdAt = memory.createdAt ?? memory.metadata?.createdAt;
	return {
		id: memory.id,
		text: text.trim(),
		createdAt: createdAt ? new Date(createdAt as string | number | Date).toISOString() : null
	};
}

/** A missing or unavailable Mem0 client is intentionally non-fatal for tutoring. */
export async function searchTutorMemories(
	userId: string,
	query: string,
	loadedProfile?: TutorProfileView
): Promise<TutorMemory[]> {
	const client = getMemoryClient();
	if (!client || !query.trim()) return [];
	const profile = loadedProfile ?? (await getTutorProfileView(userId));
	if (!profile.memoryEnabled || !profile.memoryDisclosureSeenAt) return [];
	const mem0UserId = await getMem0UserId(userId);
	const result = await client.search(query.slice(0, 1_000), {
		filters: getTutorMemoryFilters(mem0UserId),
		topK: 5
	});
	return result.results
		.map(toTutorMemory)
		.filter((memory): memory is TutorMemory => memory !== null);
}

export async function addTutorMemoryExchange(
	userId: string,
	exchange: { user: string; assistant: string },
	surface: 'tutor' | 'pip' = 'tutor'
): Promise<boolean> {
	const client = getMemoryClient();
	if (!client) return false;
	const profile = await getTutorProfileView(userId);
	if (!profile.memoryEnabled || !profile.memoryDisclosureSeenAt) return false;
	const mem0UserId = await getMem0UserId(userId);
	await client.add(
		[
			{
				role: 'user',
				content: exchange.user.slice(0, MAX_TUTOR_MEMORY_EXCHANGE_CHARS)
			},

			{
				role: 'assistant',
				content: exchange.assistant.slice(0, MAX_TUTOR_MEMORY_EXCHANGE_CHARS)
			}
		],
		{
			userId: mem0UserId,
			filters: getTutorMemoryFilters(mem0UserId),
			metadata: { appId: getTutorMemoryScope(), surface }
		}
	);
	return true;
}

export async function listTutorMemories(userId: string): Promise<TutorMemory[]> {
	const mem0UserId = await getMem0UserId(userId);
	const sql = getMemorySql();
	if (!sql) return [];

	const rows = (await sql.query(
		`SELECT id, payload FROM ${getTutorMemoryTable()} WHERE payload->>'user_id' = $1 ORDER BY payload->>'createdAt' DESC`,
		[mem0UserId]
	)) as Array<{ id: string; payload: Record<string, unknown> }>;

	return rows
		.map((row) => toTutorMemory({ id: row.id, metadata: row.payload }))
		.filter((memory): memory is TutorMemory => memory !== null);
}

export async function deleteTutorMemory(userId: string, memoryId: string): Promise<void> {
	const memories = await listTutorMemories(userId);
	if (!memories.some((memory) => memory.id === memoryId)) {
		throw new Error('Tutor memory was not found');
	}
	const sql = getMemorySql();
	if (!sql) throw new Error('Tutor memory is not configured');
	await sql.query(
		`DELETE FROM ${getTutorMemoryTable()} WHERE id = $1 AND payload->>'user_id' = $2`,
		[memoryId, await getMem0UserId(userId)]
	);
}

export async function deleteAllTutorMemoriesById(mem0UserId: string): Promise<void> {
	const sql = getMemorySql();
	if (!sql) throw new Error('Tutor memory is not configured');
	const table = getTutorMemoryTable();
	await sql.transaction([
		sql.query(`DELETE FROM ${table}_entities WHERE payload->>'user_id' = $1`, [mem0UserId]),
		sql.query(`DELETE FROM ${table} WHERE payload->>'user_id' = $1`, [mem0UserId])
	]);
}

export async function deleteAllTutorMemories(userId: string): Promise<void> {
	await deleteAllTutorMemoriesById(await getMem0UserId(userId));
}

export async function saveTutorNote(userId: string, text: string, memoryId?: string) {
	const client = getMemoryClient();
	const profile = await getTutorProfileView(userId);
	if (!client || !profile.memoryEnabled || !profile.memoryDisclosureSeenAt)
		throw new Error('Memory unavailable');
	if (memoryId) {
		if (!(await listTutorMemories(userId)).some((m) => m.id === memoryId))
			throw new Error('Memory not found');
		await client.update(memoryId, text);
	} else {
		await client.add([{ role: 'user', content: text }], {
			infer: false,
			userId: await getMem0UserId(userId),
			metadata: { appId: getTutorMemoryScope(), surface: 'pip' }
		});
	}
}
