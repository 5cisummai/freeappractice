import { beforeEach, describe, expect, it, vi } from 'vitest';

const { limitQuestionPoolRequests } = vi.hoisted(() => ({
	limitQuestionPoolRequests: vi.fn()
}));

vi.mock('#lib/server/api-rate-limit.server.js', () => ({ limitQuestionPoolRequests }));
vi.mock('#lib/server/question-request-metrics.js', () => ({
	capturePathQuestionRequestMetric: vi.fn(),
	createQuestionPathMetrics: () => ({})
}));

import { getUnitsForCourse } from '#lib/catalog/courses.js';
import { createQuestionPoolRequest } from '#lib/server/question-pool-request.server.js';

const biologyUnits = getUnitsForCourse('AP Biology');

function post(body: unknown) {
	return new Request('http://localhost/api/question', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
}

describe('createQuestionPoolRequest unit resolution', () => {
	beforeEach(() => {
		limitQuestionPoolRequests.mockResolvedValue({
			allowed: true,
			retryAt: null,
			limit: 20,
			degraded: false
		});
	});

	it.each(['', 'All Units'] as const)('resolves %j to a catalog unit', async (unit) => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const prepared = await createQuestionPoolRequest(
			post({ course: 'AP Biology', unit })
		).prepare();

		expect(prepared.ok).toBe(true);
		if (!prepared.ok) return;
		expect(prepared.value.unit).toBe(biologyUnits[0]);
		vi.restoreAllMocks();
	});

	it('keeps an explicitly selected catalog unit', async () => {
		const unit = biologyUnits[2]!;
		const prepared = await createQuestionPoolRequest(
			post({ course: 'AP Biology', unit })
		).prepare();

		expect(prepared.ok).toBe(true);
		if (!prepared.ok) return;
		expect(prepared.value.unit).toBe(unit);
	});
});
