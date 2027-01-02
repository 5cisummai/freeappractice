import { describe, expect, it } from 'vitest';
import { canAdoptBaseline } from '../../scripts/baseline';
import history from '../../scripts/baseline-history.json';

const applied = () => Object.entries(history).map(([id, checksum]) => ({ id, checksum }));

describe('PostgreSQL baseline adoption', () => {
	it('runs the generated migration on an empty database', () => {
		expect(canAdoptBaseline([])).toBe(false);
	});

	it('adopts a fully applied history without replaying DDL', () => {
		expect(canAdoptBaseline(applied())).toBe(true);
	});

	it('accepts the previously supported FRQ migration alias', () => {
		const rows = applied().map((row) => ({
			...row,
			id: row.id === '0027_windy_william_stryker' ? '0026_windy_william_stryker' : row.id
		}));
		expect(canAdoptBaseline(rows)).toBe(true);
	});

	it('rejects an incomplete migration history', () => {
		expect(() => canAdoptBaseline(applied().slice(0, -1))).toThrow('0029_pretty_landau');
	});

	it('rejects a modified historical migration', () => {
		const rows = applied();
		rows[0].checksum = 'changed';
		expect(() => canAdoptBaseline(rows)).toThrow('different checksum');
	});

	it('rejects an unrelated migration ledger instead of replaying the baseline', () => {
		expect(() => canAdoptBaseline([{ id: 'unrelated', checksum: 'unknown' }])).toThrow(
			'Cannot adopt baseline'
		);
	});
});
