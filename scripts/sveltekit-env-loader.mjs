/**
 * Node custom loader so ops scripts can import SvelteKit `$app/env/*` modules.
 * Used via: tsx --import ./scripts/sveltekit-env-register.mjs <script>
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envSource = readFileSync(join(root, 'src/env.ts'), 'utf8');

function collectKeys(isPublic) {
	const keys = [];
	// Matches both single-line and multi-line defineEnvVars entries.
	const re = /\n\t([A-Z][A-Z0-9_]*):\s*\{([^}]*)\}/g;
	for (const match of envSource.matchAll(re)) {
		const name = match[1];
		const body = match[2] ?? '';
		const pub = /public:\s*true/.test(body);
		if (pub === isPublic) keys.push(name);
	}
	return keys;
}

const privateKeys = collectKeys(false);
const publicKeys = collectKeys(true);

function envModule(keys) {
	return keys
		.map((key) => {
			const value = process.env[key];
			return `export const ${key} = ${value === undefined ? 'undefined' : JSON.stringify(value)};`;
		})
		.join('\n');
}

const SHIMS = new Map([
	[
		'$app/env/private',
		{
			shortCircuit: true,
			url: `data:text/javascript,${encodeURIComponent(envModule(privateKeys))}`
		}
	],
	[
		'$app/env/public',
		{
			shortCircuit: true,
			url: `data:text/javascript,${encodeURIComponent(envModule(publicKeys))}`
		}
	],
	[
		'$app/env',
		{
			shortCircuit: true,
			url: `data:text/javascript,${encodeURIComponent(
				`export const browser = false; export const building = false; export const dev = true; export const version = 'script';`
			)}`
		}
	]
]);

export async function resolve(specifier, context, nextResolve) {
	const shim = SHIMS.get(specifier);
	if (shim) return shim;
	return nextResolve(specifier, context);
}
