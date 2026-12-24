import { reactions, type Reaction } from './reactions.js';
import { tool } from 'ai';
import { z } from 'zod';
import { getUnitsForCourse, isMcqPracticeCourse } from '#lib/catalog/courses.js';
import { getFrqCourseProfile } from '#lib/question-bank/frq/profiles.server.js';
import { findActiveQuestionsForQuiz } from '#lib/question-bank/mcq/repository.server.js';
import { getUserProgress } from '#lib/users/model.server.js';
import { addStudyPlanDays, saveStudyPlan } from '#lib/agent/plans/store.server.js';
import {
	publicTutorMemory,
	searchTutorMemories,
	saveTutorNote,
	resolveTutorMemoryId,
	deleteTutorMemory
} from '#lib/agent/memory/service.server.js';
import type { TutorProfileView } from '#lib/agent/personalization/types.js';
import { isCheckpointBlock, lessonDocumentSchema } from '#lib/lessons/schema.js';
import { normalizeLessonDocument } from '#lib/lessons/normalize.server.js';
import { saveDickieLesson } from '#lib/lessons/store.server.js';
import { searchHistory } from './conversation.server.js';
import { recentActivity } from './context.server.js';

const course = z.string().trim().min(1).max(100);
const task = z.object({
	course,
	unit: z.string().max(160),
	mode: z.enum(['review', 'mcq', 'frq']),
	day: z.number().int().min(0).max(6),
	minutes: z.number().int().min(5).max(30)
});
const plan = z.object({ tasks: z.array(task).min(1).max(14) });
const note = z.string().trim().min(1).max(300);
const memoryId = z.string().min(1).max(100);
const memory = z.discriminatedUnion('action', [
	z.object({ action: z.literal('remember'), text: note }),
	z.object({ action: z.literal('update'), memoryId, text: note }),
	z.object({ action: z.literal('forget'), memoryId })
]);
export const proposalSchema = z.union([
	plan.extend({ kind: z.literal('plan'), startsOn: z.iso.date() }),
	z.object({ kind: z.literal('memory'), change: memory, previous: z.string().optional() }),
	z.object({ kind: z.literal('lesson'), lesson: lessonDocumentSchema })
]);
export type Proposal = z.infer<typeof proposalSchema>;
export function memoryAllowed(profile: TutorProfileView) {
	return profile.memoryEnabled && !!profile.memoryDisclosureSeenAt;
}
export async function applyProposal(userId: string, id: string, proposal: Proposal) {
	if (proposal.kind === 'plan') {
		const tasks = proposal.tasks.map((t, index) => ({
			id: `${id}-${index}`,
			course: t.course,
			unit: t.unit,
			mode: t.mode,
			date: addStudyPlanDays(proposal.startsOn, t.day),
			durationMinutes: t.minutes,
			status: 'todo' as const,
			practiceHref:
				t.mode === 'review'
					? undefined
					: '/app/practice?' +
						new URLSearchParams({
							course: t.course,
							unit: t.unit,
							...(t.mode === 'frq' ? { mode: 'frq' } : {})
						})
		}));
		await saveStudyPlan(userId, { startsOn: proposal.startsOn, tasks }, { behavior: 'merge' });
		return;
	}
	if (proposal.kind === 'lesson') {
		await saveDickieLesson(userId, id, proposal.lesson);
		return;
	}
	const change = proposal.change;
	if (change.action === 'remember') return saveTutorNote(userId, change.text);
	const target = await resolveTutorMemoryId(userId, change.memoryId);
	if (!target) throw new Error('Memory no longer available');
	if (change.action === 'forget') return deleteTutorMemory(userId, target);
	await saveTutorNote(userId, change.text, target);
}

export function dickieTools(userId: string, profile: TutorProfileView) {
	let proposal: Proposal | undefined;
	let practice: { questionId: string; correctAnswer: string; explanation: string } | undefined;
	const propose = (value: Proposal) => {
		if (proposal) return { error: 'One proposal per reply.' };
		proposal = value;
		return { pendingApproval: true, proposal };
	};
	const seen = new Map<string, string>();
	let asked = false;
	let reaction: Reaction | undefined;
	const tools = {
		reactToMessage: tool({
			description:
				'React to the latest student message with one emoji when explicitly requested or to celebrate a milestone. Use sparingly. Do not describe the reaction in your reply.',
			inputSchema: z.object({ emoji: z.enum(reactions) }),
			execute: async ({ emoji }) => {
				reaction = emoji;
				return { reacted: true };
			}
		}),
		askStudent: tool({
			description:
				'Ask one clarification question when essential information is missing. The widget displays the question and optional choices. Do not use for approvals or practice.',
			inputSchema: z.object({
				prompt: z.string().trim().min(1).max(500),
				options: z.array(z.string().trim().min(1).max(120)).min(2).max(5).optional()
			}),
			execute: async ({ prompt, options }) => {
				if (asked) return { error: 'Wait for the student to answer.' };
				asked = true;
				return { widget: { kind: 'question' as const, prompt, options: options ?? [] } };
			}
		}),
		getProgress: tool({
			description: 'Inspect mastery and attempts by unit, optionally for one course.',
			inputSchema: z.object({ course: course.optional() }),
			execute: async ({ course }) =>
				(await getUserProgress(userId)).filter((p) => !course || p.course === course).slice(0, 20)
		}),
		getRecentActivity: tool({
			description: 'Recent quiz, MCQ and written response results for a course.',
			inputSchema: z.object({ course }),
			execute: ({ course }) => recentActivity(userId, course)
		}),
		searchHistory: tool({
			description: 'Search older messages in this student’s Dickie timeline by literal phrase.',
			inputSchema: z.object({ query: z.string().trim().min(2).max(120) }),
			execute: ({ query }) => searchHistory(userId, query)
		}),
		givePracticeQuestion: tool({
			description:
				'Get a real standalone MCQ. Use exact catalog course, optionally unit. The widget displays the prompt and choices. Wait for an answer.',
			inputSchema: z.object({ course, unit: z.string().optional() }),
			execute: async ({ course, unit }) => {
				const units = getUnitsForCourse(course);
				if (!isMcqPracticeCourse(course) || !units.length) return { error: 'Unsupported course' };
				if (unit && !units.includes(unit)) return { units };
				const rows = await findActiveQuestionsForQuiz({
					course,
					units: unit ? [unit] : units,
					limit: 5
				});
				const q = rows.find((q) => !q.hasDiagram && !q.diagramSpec && !q.stimulus && !q.stimulusId);
				if (!q) return { error: 'No standalone question available.' };
				if (asked) return { error: 'Wait for the student to answer.' };
				asked = true;
				practice = {
					questionId: q.questionId,
					correctAnswer: q.correctAnswer,
					explanation: q.explanation.slice(0, 2000)
				};
				return {
					widget: {
						kind: 'practice' as const,
						prompt: q.question,
						options: [q.optionA, q.optionB, q.optionC, q.optionD]
					}
				};
			}
		}),
		manageStudyPlan: tool({
			description:
				'Propose adding tasks to a weekly plan. Day 0 is today UTC. Use exact catalog units. Requires student approval.',
			inputSchema: plan,
			execute: async ({ tasks }) => {
				for (const t of tasks) {
					const units = getUnitsForCourse(t.course);
					if (
						!units.includes(t.unit) ||
						(t.mode === 'frq' && !getFrqCourseProfile(t.course)) ||
						(t.mode === 'mcq' && !isMcqPracticeCourse(t.course))
					)
						return { error: 'Check course and unit', course: t.course, units };
				}
				return propose({ kind: 'plan', startsOn: new Date().toISOString().slice(0, 10), tasks });
			}
		}),
		proposeLesson: tool({
			description:
				'Propose a structured remedial lesson for the student. Ground it in progress and mistakes. Requires student approval before it is saved.',
			inputSchema: lessonDocumentSchema,
			execute: async (lesson) => {
				const units = getUnitsForCourse(lesson.course);
				if (!units.length) return { error: 'Unsupported course', course: lesson.course };
				if (lesson.unit && !units.includes(lesson.unit)) {
					return { error: 'Check course and unit', course: lesson.course, units };
				}
				if (lesson.blocks.length < 3) {
					return { error: 'Lessons need at least 3 blocks.' };
				}
				const last = lesson.blocks[lesson.blocks.length - 1];
				if (!last || last.type !== 'recap') {
					return { error: 'The last block must be a recap.' };
				}
				if (!lesson.blocks.some(isCheckpointBlock)) {
					return { error: 'Include at least one knowledge_check or prediction.' };
				}
				let normalized;
				try {
					normalized = normalizeLessonDocument(lesson, 'pip');
				} catch (error) {
					return {
						error: error instanceof Error ? error.message : 'Invalid lesson diagram'
					};
				}
				return propose({ kind: 'lesson', lesson: normalized });
			}
		}),
		...(memoryAllowed(profile)
			? {
					manageMemory: tool({
						description:
							'Find learning notes first, then propose remembering, correcting or forgetting a learning preference only on explicit request. Never include personal identifiers or secrets.',
						inputSchema: z.object({
							operation: z.union([z.object({ action: z.literal('search'), query: note }), memory])
						}),
						execute: async ({ operation }) => {
							if (operation.action === 'search') {
								const notes = await searchTutorMemories(userId, operation.query, profile);
								const items = await Promise.all(notes.map((n) => publicTutorMemory(userId, n)));
								for (const item of items) seen.set(item.id, item.text);
								return items;
							}
							if (operation.action === 'remember')
								return propose({ kind: 'memory', change: operation });
							const previous = seen.get(operation.memoryId);
							if (!previous) return { error: 'Find the saved note first.' };
							return propose({ kind: 'memory', change: operation, previous });
						}
					})
				}
			: {})
	};
	return {
		tools,
		get reaction() {
			return reaction;
		},
		get practice() {
			return practice;
		},
		get proposal() {
			return proposal;
		}
	};
}
