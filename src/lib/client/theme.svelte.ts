import {
	modeStorageKey,
	setMode,
	setTheme,
	theme,
	themeStorageKey,
	userPrefersMode
} from 'mode-watcher';

export type ModeTheme = 'light' | 'dark' | 'system';
export type Theme = ModeTheme | 'christmas';

export const DEFAULT_THEME = 'light' satisfies ModeTheme;

export const THEMES = ['light', 'dark', 'system', 'christmas'] as const satisfies readonly Theme[];

export const THEME_LABELS: Record<Theme, string> = {
	light: 'Light',
	dark: 'Dark',
	system: 'System',
	christmas: 'Christmas'
};

const LEGACY_STORAGE_KEY = 'fap_settings';
const CHRISTMAS_THEME = 'christmas';

export function isTheme(value: string): value is Theme {
	return (THEMES as readonly string[]).includes(value);
}

export function getAppearancePreference(): Theme {
	if (theme.current === CHRISTMAS_THEME) return 'christmas';
	const mode = userPrefersMode.current;
	return mode === 'light' || mode === 'dark' || mode === 'system' ? mode : DEFAULT_THEME;
}

class ThemeController {
	constructor() {
		if (typeof window === 'undefined') return;

		// Migrate the old app-owned preference once. mode-watcher is the sole
		// persistence owner after this point.
		try {
			if (localStorage.getItem(themeStorageKey.current) === CHRISTMAS_THEME) {
				setMode('light');
			}
			if (!localStorage.getItem(modeStorageKey.current)) {
				const saved = localStorage.getItem(LEGACY_STORAGE_KEY);
				const value = saved ? (JSON.parse(saved) as { theme?: unknown }).theme : undefined;
				if (value === 'light' || value === 'dark' || value === 'system') {
					setMode(value);
				}
			}
			localStorage.removeItem(LEGACY_STORAGE_KEY);
		} catch {
			// mode-watcher still applies its default when browser storage is unavailable.
		}
	}

	set(next: Theme): void {
		if (next === 'christmas') {
			setTheme(CHRISTMAS_THEME);
			setMode('light');
			return;
		}

		setTheme('');
		setMode(next);
	}
}

export const themeController = new ThemeController();
