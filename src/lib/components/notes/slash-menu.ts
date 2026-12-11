export type SlashItemMeta = {
	id: string;
	label: string;
	hint: string;
	keywords: readonly string[];
};

export type SlashQueryMatch = {
	/** Text typed after the slash, e.g. "hea" for "/hea". */
	query: string;
	/** Offset of the '/' within the examined text. */
	slashOffset: number;
};

/**
 * Detect a trailing slash command in the text before the cursor.
 * Matches a '/' at the start of the text block or after whitespace,
 * followed by query characters (no spaces, no further slashes).
 */
export function detectSlashQuery(textBeforeCursor: string): SlashQueryMatch | null {
	const match = /(?:^|\s)\/([^\s/]*)$/u.exec(textBeforeCursor);
	if (!match) return null;
	return {
		query: match[1] ?? '',
		slashOffset: match.index + match[0].length - (match[1]?.length ?? 0) - 1
	};
}

/** Filter slash items by label or keyword (case-insensitive substring). */
export function filterSlashItems<T extends Pick<SlashItemMeta, 'label' | 'keywords'>>(
	items: readonly T[],
	query: string
): T[] {
	const normalizedQuery = query.trim().toLowerCase();
	if (!normalizedQuery) return [...items];
	return items.filter((item) => {
		if (item.label.toLowerCase().includes(normalizedQuery)) return true;
		return item.keywords.some((keyword) => keyword.toLowerCase().includes(normalizedQuery));
	});
}
