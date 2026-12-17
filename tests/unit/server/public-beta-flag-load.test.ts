import { beforeEach, describe, expect, it, vi } from 'vitest';
import { load as rootLayout } from '../../../src/routes/+layout.server';
import { load as marketingLayout } from '../../../src/routes/(marketing)/+layout.server';
import { load as homePage } from '../../../src/routes/+page.server';
import { load as pricingPage } from '../../../src/routes/pricing/+page.server';
import { load as practicePage } from '../../../src/routes/practice/[...slug]/+page.server';

const { readFlag } = vi.hoisted(() => ({
	readFlag: vi.fn<(request: Request) => Promise<boolean>>()
}));

vi.mock('#lib/flags.js', () => ({ isSuperFreeBetaEnabled: readFlag }));
vi.mock('#lib/users/assistant-preferences.server.js', () => ({
	getAssistantFeaturesEnabledForRequest: vi.fn(async () => false)
}));
vi.mock('#lib/seo/sample-questions.server.js', () => ({
	getSeoSampleQuestionsForPage: vi.fn(async () => [])
}));

describe('public Super beta flag loading', () => {
	beforeEach(() => readFlag.mockReset());

	it('does not evaluate flags from the shared root layout, even for signed-in requests', async () => {
		const data = await rootLayout({
			locals: { userId: 'user-1' },
			depends: vi.fn()
		} as Partial<Parameters<typeof rootLayout>[0]> as Parameters<typeof rootLayout>[0]);

		expect(data).toEqual({ userId: 'user-1', assistantFeaturesEnabled: false });
		expect(readFlag).not.toHaveBeenCalled();
	});

	it('keeps the homepage in free beta without evaluating the flag', async () => {
		readFlag.mockResolvedValue(false);
		const request = new Request('https://freeappractice.org');
		expect(await homePage({ request } as Parameters<typeof homePage>[0])).toEqual({
			superFreeBetaEnabled: true
		});
		expect(readFlag).not.toHaveBeenCalled();
	});

	it.each([true, false])('keeps the flag value (%s) on public pages that still use it', async (value) => {
		readFlag.mockResolvedValue(value);
		const request = new Request('https://freeappractice.org');
		expect(await marketingLayout({ request } as Parameters<typeof marketingLayout>[0])).toEqual({
			superFreeBetaEnabled: value
		});
		expect(await pricingPage({ request } as Parameters<typeof pricingPage>[0])).toEqual({
			superFreeBetaEnabled: value
		});
		expect(
			await practicePage({
				request,
				params: { slug: 'ap-physics-1' }
			} as Parameters<typeof practicePage>[0])
		).toMatchObject({ superFreeBetaEnabled: value, sampleQuestions: [] });
		expect(readFlag.mock.calls).toEqual([[request], [request], [request]]);
	});
});
