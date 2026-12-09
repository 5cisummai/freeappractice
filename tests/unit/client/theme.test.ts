import { describe, expect, it } from 'vitest';
import { isTheme, THEME_LABELS, THEMES } from '#lib/client/theme.svelte.js';

describe('theme helpers', () => {
	it('accepts the supported appearance options', () => {
		expect(THEMES).toEqual(['light', 'dark', 'system', 'christmas']);
		expect(isTheme('light')).toBe(true);
		expect(isTheme('dark')).toBe(true);
		expect(isTheme('system')).toBe(true);
		expect(isTheme('christmas')).toBe(true);
		expect(isTheme('sepia')).toBe(false);
	});

	it('labels christmas after the standard modes', () => {
		expect(THEME_LABELS.christmas).toBe('Christmas');
		expect(Object.keys(THEME_LABELS)).toEqual(['light', 'dark', 'system', 'christmas']);
	});
});
