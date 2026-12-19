import { apiFetch, getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
import type { ExamSection } from '#lib/exams/session.js';

type ExamAttempt = {
	id: string;
	sections: readonly ExamSection[];
	responses: Record<string, string>;
	sectionIndex: number;
	sectionStartedAt: string | null;
	status: 'in_progress' | 'submitted';
	revision: number;
};

type ExamSnapshot = { attempt: ExamAttempt; serverTime: string };
type ExamSetup = { sections: readonly ExamSection[] } | ExamSnapshot;

type ExamAction = 'start' | 'save' | 'finish';

export function createExamCore(setup: ExamSetup) {
	const initial = 'attempt' in setup ? setup : null;
	const sections = 'attempt' in setup ? setup.attempt.sections : setup.sections;
	const attemptId = initial?.attempt.id;
	let sectionIndex = $state(initial?.attempt.sectionIndex ?? 0);
	let itemIndex = $state(0);
	let submitted = $state(initial?.attempt.status === 'submitted');
	let startedAt = $state(
		initial?.attempt.sectionStartedAt ? Date.parse(initial.attempt.sectionStartedAt) : null
	);
	let finishedAt = $state<number | null>(null);
	let revision = initial?.attempt.revision ?? 0;
	let serverOffset = $state(initial ? Date.parse(initial.serverTime) - Date.now() : 0);
	let now = $state(Date.now());
	const initialResponses = { ...initial?.attempt.responses };
	let savedResponses = $state.raw<Readonly<Record<string, string>>>(initialResponses);
	let draftResponses = $state.raw<Readonly<Record<string, string>>>(initialResponses);
	let flags = $state.raw<ReadonlySet<string>>(new Set());
	let pending = $state<ExamAction | null>(null);
	let error = $state.raw<Error | null>(null);
	let expiryAttempted = false;

	const section = $derived(sections[sectionIndex]);
	const item = $derived(section?.items[itemIndex]);
	const active = $derived(Boolean(!submitted && section && startedAt !== null));
	const elapsedMs = $derived(
		startedAt === null ? 0 : Math.max(0, (finishedAt ?? now + serverOffset) - startedAt)
	);
	const deadline = $derived(
		active && startedAt !== null && section?.timeLimitMs != null
			? startedAt + section.timeLimitMs
			: null
	);
	const remainingMs = $derived(
		deadline === null ? null : Math.max(0, deadline - now - serverOffset)
	);
	const unsavedResponses = $derived.by(() =>
		Object.fromEntries(
			(section?.items ?? []).flatMap(({ id }) => {
				const value = draftResponses[id];
				return value !== undefined && value !== savedResponses[id] ? [[id, value]] : [];
			})
		)
	);

	function goTo(index: number): boolean {
		if (!active || !Number.isInteger(index) || !section?.items[index]) return false;
		itemIndex = index;
		return true;
	}

	function setResponse(itemId: string, kind: ExamSection['kind'], value: string): boolean {
		if (!active || pending === 'finish' || section?.kind !== kind) return false;
		if (deadline !== null && Date.now() + serverOffset >= deadline) return false;
		if (!section.items.some(({ id }) => id === itemId) || value.length > 50_000) return false;
		draftResponses = { ...draftResponses, [itemId]: value };
		return true;
	}

	function getFrqResponse(itemId: string): Record<string, string> {
		try {
			const response: unknown = JSON.parse(draftResponses[itemId] ?? '{}');
			if (!response || typeof response !== 'object' || Array.isArray(response)) return {};
			return Object.fromEntries(
				Object.entries(response).filter(([, value]) => typeof value === 'string')
			);
		} catch {
			return {};
		}
	}

	function toggleFlag(itemId: string): boolean {
		if (!active || !section?.items.some(({ id }) => id === itemId)) return false;
		const updated = new Set(flags);
		if (!updated.delete(itemId)) updated.add(itemId);
		flags = updated;
		return true;
	}

	async function mutate(
		action: ExamAction,
		changes: Record<string, string> = {},
		localStart = Date.now()
	): Promise<boolean> {
		pending = action;
		error = null;
		try {
			if (attemptId) {
				const response = await apiFetch('/api/me/exam-attempts/' + encodeURIComponent(attemptId), {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ action, revision, responses: changes })
				});
				const payload = await readJsonOrNull<ExamSnapshot & { error?: string }>(response);
				if (!response.ok || !payload?.attempt) {
					throw new Error(getResponseMessage(payload, 'Could not update the exam.'));
				}
				const { attempt, serverTime } = payload;
				revision = attempt.revision;
				serverOffset = Date.parse(serverTime) - Date.now();
				sectionIndex = attempt.sectionIndex;
				startedAt = attempt.sectionStartedAt ? Date.parse(attempt.sectionStartedAt) : null;
				submitted = attempt.status === 'submitted';
				savedResponses = attempt.responses;
				if (action !== 'save') draftResponses = { ...savedResponses };
			} else if (action === 'start') {
				startedAt = localStart;
				finishedAt = null;
			} else if (action === 'finish') {
				savedResponses = draftResponses;
				submitted = sectionIndex === sections.length - 1;
				if (submitted) finishedAt = Date.now();
				else {
					sectionIndex++;
					startedAt = null;
				}
			}
			if (action !== 'save') {
				itemIndex = 0;
				expiryAttempted = false;
			}
			return true;
		} catch (cause) {
			error = cause instanceof Error ? cause : new Error('Could not update the exam.');
			return false;
		} finally {
			now = Date.now();
			pending = null;
		}
	}

	async function startSection(localStart?: number): Promise<boolean> {
		if (pending || submitted || !section || active) return false;
		return mutate('start', {}, localStart);
	}

	async function save(): Promise<boolean> {
		now = Date.now();
		if (pending || !active || remainingMs === 0) return false;
		if (!attemptId || !Object.keys(unsavedResponses).length) return true;
		return mutate('save', unsavedResponses);
	}

	async function submitSection(): Promise<boolean> {
		now = Date.now();
		if (pending || !active) return false;
		// A persisted attempt can close after expiry, but its API rejects late answers.
		return mutate('finish', attemptId && remainingMs === 0 ? {} : unsavedResponses);
	}

	/** Call from the host clock while mounted. Expiry submits once; failures can be retried. */
	async function tick(): Promise<void> {
		now = Date.now();
		if (!active || pending || expiryAttempted || remainingMs !== 0) return;
		expiryAttempted = true;
		await submitSection();
	}

	return {
		get section() {
			return section;
		},
		get sectionIndex() {
			return sectionIndex;
		},
		get item() {
			return item;
		},
		get itemIndex() {
			return itemIndex;
		},
		get active() {
			return active;
		},
		get submitted() {
			return submitted;
		},
		get elapsedMs() {
			return elapsedMs;
		},
		get remainingMs() {
			return remainingMs;
		},
		get responses() {
			return draftResponses;
		},
		get flags() {
			return flags;
		},
		get pending() {
			return pending;
		},
		get error() {
			return error;
		},
		goTo,
		next: () => goTo(itemIndex + 1),
		previous: () => goTo(itemIndex - 1),
		setMcqResponse: (itemId: string, option: string | null) =>
			setResponse(itemId, 'mcq', option ?? ''),
		setFrqResponse: (itemId: string, response: Readonly<Record<string, string>>) =>
			setResponse(itemId, 'frq', JSON.stringify(response)),
		getFrqResponse,
		toggleFlag,
		startSection,
		save,
		submitSection,
		tick
	};
}
