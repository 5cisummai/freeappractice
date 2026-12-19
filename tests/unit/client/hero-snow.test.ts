import { describe, expect, it } from 'vitest';
import { settleSnow } from '#lib/components/marketing/hero-snow.js';

describe('hero snowfall accumulation', () => {
	it('adds snow where flakes land and spreads repeated impacts to nearby low spots', () => {
		const depths = new Float32Array(7);
		settleSnow(depths, 3, 2);
		expect([...depths]).toEqual([0, 0, 0, 2, 0, 0, 0]);
		settleSnow(depths, 3, 2);
		expect([...depths]).toEqual([0, 2, 0, 2, 0, 0, 0]);
	});

	it('bounds accumulation at the card edge', () => {
		const depths = new Float32Array(3);
		for (let i = 0; i < 100; i++) settleSnow(depths, 0, 2);
		expect([...depths]).toEqual([16, 16, 16]);
	});
});
