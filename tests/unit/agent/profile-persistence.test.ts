/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tutorProfileClasses, tutorProfiles, tutorTargetDates } from '#lib/server/neon/schema.js';

const mocks = vi.hoisted(() => ({
	transaction: vi.fn(),
	select: vi.fn(),
	update: vi.fn(),
	delete: vi.fn(),
	insert: vi.fn(),
	writes: [] as Array<Record<string, unknown>>
}));

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: () => ({
		transaction: mocks.transaction,
		select: mocks.select,
		update: mocks.update,
		delete: mocks.delete,
		insert: mocks.insert
	})
}));
import { updateTutorProfile } from '#lib/dickie/personalization/profile.server.js';

function query(kind: string, table: unknown) {
	const value: Record<string, unknown> = { kind, table };
	mocks.writes.push(value);
	return value;
}

describe('tutor profile persistence', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.writes.length = 0;
		mocks.select.mockImplementation(() => ({
			from: (table: unknown) => {
				const query: any = {
					where: () => query,
					orderBy: vi.fn().mockResolvedValue([]),
					limit: vi.fn().mockResolvedValue(
						table === tutorProfiles
							? [
									{
										userId: 'user-1',
										mem0UserId: 'memory-1',
										selectedApClasses: [],
										targetDates: [],
										studyAvailability: '',
										teachingStyle: 'socratic',
										memoryEnabled: true,
										createdAt: new Date('2026-01-01T00:00:00.000Z'),
										updatedAt: new Date('2026-01-01T00:00:00.000Z')
									}
								]
							: []
					),
					then: (resolve: (rows: unknown[]) => unknown, reject: (error: unknown) => unknown) =>
						Promise.resolve([]).then(resolve, reject)
				};
				return query;
			}
		}));
		mocks.update.mockImplementation((table: unknown) => {
			const result = query('update', table);
			result.set = (values: unknown) => {
				result.values = values;
				return result;
			};
			result.where = () => result;
			return result;
		});
		mocks.delete.mockImplementation((table: unknown) => {
			const result = query('delete', table);
			result.where = () => result;
			return result;
		});
		mocks.insert.mockImplementation((table: unknown) => {
			const result = query('insert', table);
			result.values = (values: unknown) => {
				result.valuesArg = values;
				return result;
			};
			return result;
		});
		mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => {
			await fn({
				update: mocks.update,
				delete: mocks.delete,
				insert: mocks.insert
			});
		});
	});

	it('updates the parent and replaces both relation sets in one transaction', async () => {
		const result = await updateTutorProfile('user-1', {
			selectedApClasses: ['AP Biology', 'AP Chemistry'],
			targetDates: [{ course: 'AP Biology', targetDate: '2027-05-10' }],
			studyAvailability: 'Weeknights'
		});

		expect(mocks.transaction).toHaveBeenCalledOnce();
		expect(mocks.writes.map((write) => write.table)).toEqual([
			tutorProfiles,
			tutorProfileClasses,
			tutorProfileClasses,
			tutorTargetDates,
			tutorTargetDates
		]);
		expect(result.selectedApClasses).toEqual(['AP Biology', 'AP Chemistry']);
		expect(result.studyAvailability).toBe('Weeknights');
	});
});
