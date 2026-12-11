import { describe, expect, it } from 'vitest';
import {
	detectSlashQuery,
	filterSlashItems,
	type SlashItemMeta
} from '#lib/components/notes/slash-menu.js';

describe('detectSlashQuery', () => {
	it('matches a slash at the start of the block', () => {
		expect(detectSlashQuery('/')).toEqual({ query: '', slashOffset: 0 });
		expect(detectSlashQuery('/hea')).toEqual({ query: 'hea', slashOffset: 0 });
	});

	it('matches a slash after whitespace', () => {
		expect(detectSlashQuery('hello /tab')).toEqual({ query: 'tab', slashOffset: 6 });
	});

	it('does not match mid-word slashes, spaces after the query, or plain text', () => {
		expect(detectSlashQuery('and/or')).toBeNull();
		expect(detectSlashQuery('/heading one')).toBeNull();
		expect(detectSlashQuery('hello world')).toBeNull();
		expect(detectSlashQuery('')).toBeNull();
	});
});

const items: SlashItemMeta[] = [
	{ id: 'h1', label: 'Heading 1', hint: 'Big section heading', keywords: ['title', 'h1'] },
	{ id: 'task', label: 'Task list', hint: 'Track tasks', keywords: ['todo', 'checklist'] },
	{ id: 'table', label: 'Table', hint: 'Insert a table', keywords: ['grid'] }
];

describe('filterSlashItems', () => {
	it('returns everything for an empty query', () => {
		expect(filterSlashItems(items, '')).toHaveLength(3);
	});

	it('matches labels case-insensitively', () => {
		expect(filterSlashItems(items, 'HEAD').map((item) => item.id)).toEqual(['h1']);
	});

	it('matches keywords', () => {
		expect(filterSlashItems(items, 'todo').map((item) => item.id)).toEqual(['task']);
		expect(filterSlashItems(items, 'grid').map((item) => item.id)).toEqual(['table']);
	});

	it('returns nothing when nothing matches', () => {
		expect(filterSlashItems(items, 'zzzz')).toEqual([]);
	});
});
