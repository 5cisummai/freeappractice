/**
 * Registers the `$app/env` shim loader for Node/tsx ops scripts.
 */
import { register } from 'node:module';

register('./sveltekit-env-loader.mjs', import.meta.url);
