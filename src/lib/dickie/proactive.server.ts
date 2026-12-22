import { randomUUID } from 'node:crypto';
import { and, eq, desc, sql } from 'drizzle-orm';
import { authorizeFeatureRequest } from '#lib/agent/access.server.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	conversations as threads,
	conversationMessages as messages,
	quizAttempts,
	quizAttemptQuestions,
	mcqQuestions,
	frqAttempts,
	studyTasks,
	studyPlans,
	tutorTargetDates
} from '#lib/server/neon/schema.js';
import { scheduleBackgroundTask } from '#lib/server/background-task.server.js';
import { logger } from '#lib/server/logger.js';

type Score = { id: string; course: string; unit: string; score: number | null };
type Suggestion = { key: string; text: string };
export function practiceSuggestion(kind: 'quiz' | 'frq', rows: Score[]): Suggestion | null {
	const [current, previous] = rows;
	if (!current || !previous || current.score === null || previous.score === null) return null;
	const key = `pip:${kind}:${current.id}`;
	const topic = [current.course, current.unit].filter(Boolean).join(' · ');
	const label = kind === 'quiz' ? 'quizzes' : 'written responses';
	if (current.score - previous.score >= 20)
		return {
			key,
			text: `Your last two ${topic} ${label} went from ${Math.round(previous.score)}% to ${Math.round(current.score)}%. Want to try a harder question?`
		};
	if (current.score < 65 && previous.score < 65)
		return {
			key,
			text: `Your last two ${topic} ${label} were both below 65%. Want to work through one example together?`
		};
	return null;
}

const eligible = sql`surface='pip' and last_message_at is not null
 and coalesce((context->>'lastSuggestion')::timestamptz,'-infinity') < now()-interval '24 hours'
 and coalesce((context->>'expires')::timestamptz,'-infinity')<now()
 and (context->'pending' is null or last_message_at < now()-interval '30 minutes')
 and exists(select 1 from ${messages} m where m.conversation_id=${threads.id} and m.role='user'
 and m.created_at>coalesce((context->>'lastSuggestion')::timestamptz,'-infinity'))`;

async function deliver(userId: string, suggestion: Suggestion) {
	const access = await authorizeFeatureRequest({ locals: {} }, userId, 'dickie');
	if (!access.allowed) return;
	// Same thread row as the foreground lease. Only one prompt until the student replies.
	await getNeonDatabase().execute(sql`
 with claimed as (
 update ${threads} set context=(context-'pending')||jsonb_build_object('lastSuggestion',now()),last_message_at=now(),updated_at=now()
 where user_id=${userId} and id=${'pip:' + userId} and ${eligible}
 and not exists(select 1 from ${messages} m where m.conversation_id=${threads.id} and m.client_message_id=${suggestion.key})
 returning id)
 insert into ${messages}(id,conversation_id,position,role,content,client_message_id,created_at,updated_at)
 select ${randomUUID()},id,(select max(position)+1 from ${messages} m where m.conversation_id=claimed.id),'assistant',${suggestion.text},${suggestion.key},now(),now() from claimed`);
}

async function onPractice(userId: string, kind: 'quiz' | 'frq', id: string) {
	const db = getNeonDatabase();
	const [thread] = await db
		.select({ id: threads.id })
		.from(threads)
		.where(and(eq(threads.id, 'pip:' + userId), eq(threads.userId, userId), eligible));
	if (!thread) return;
	const table = kind === 'quiz' ? quizAttempts : frqAttempts;
	const [attempt] = await db
		.select({ course: table.course, unit: table.unit })
		.from(table)
		.where(and(eq(table.id, id), eq(table.userId, userId)));
	if (!attempt) return;
	const rows = await db
		.select({
			id: table.id,
			course: table.course,
			unit: table.unit,
			score: kind === 'quiz' ? quizAttempts.scorePercent : frqAttempts.percentage
		})
		.from(table)
		.where(
			and(
				eq(table.userId, userId),
				eq(table.course, attempt.course),
				eq(table.unit, attempt.unit),
				kind === 'quiz' ? sql`${quizAttempts.answeredCount}>=5` : eq(frqAttempts.status, 'graded'),
				sql`${table.createdAt} > now()-interval '30 days'`
			)
		)
		.orderBy(desc(table.createdAt))
		.limit(2);
	if (rows[0]?.id !== id) return;
	if (kind === 'quiz' && rows.length === 2) {
		const missed = await db.execute(sql`
 select q.data->>'mainTopic' as topic
 from ${quizAttemptQuestions} a join ${mcqQuestions} q on q.question_id=a.question_id
 where a.quiz_attempt_id in (${rows[0].id},${rows[1].id}) and a.was_correct=false
 and length(trim(q.data->>'mainTopic')) between 2 and 100
 group by q.data->>'mainTopic' having count(distinct a.quiz_attempt_id)=2
 order by count(*) desc limit 1`);
		const topic = missed.rows[0]?.topic;
		if (topic)
			return deliver(userId, {
				key: `pip:quiz:${id}`,
				text: `You missed questions about ${topic} on both recent ${attempt.course} quizzes. Want to try one together?`
			});
	}
	const suggestion = practiceSuggestion(kind, rows);
	if (suggestion) await deliver(userId, suggestion);
}

export function checkPractice(userId: string, kind: 'quiz' | 'frq', id: string) {
	scheduleBackgroundTask(
		onPractice(userId, kind, id).catch(() => logger.warn('Dickie practice check failed'))
	);
}

export async function checkUpcoming() {
	const db = getNeonDatabase();
	// Rotate through active students with an upcoming target date or unfinished task.
	const candidates = await db.execute(sql`
 with due as (
 select user_id,course,target_date as day,'exam' as kind from ${tutorTargetDates}
 where target_date between current_date+1 and current_date+3
 union all
 select p.user_id,t.course,t.task_date,'task' from ${studyTasks} t join ${studyPlans} p on t.plan_id=p.id
 where t.status='todo' and t.task_date=current_date
 ), batch as (
 select id from ${threads} where ${eligible} and user_id in(select user_id from due)
 and coalesce((context->>'checkedAt')::timestamptz,'-infinity')<now()-interval '6 hours'
 order by context->>'checkedAt' nulls first limit 30
 ), checked as (
 update ${threads} set context=context||jsonb_build_object('checkedAt',now()) where id in(select id from batch) returning user_id
 )
 select distinct on (user_id) user_id,course,day::text,kind from due join checked using(user_id) order by user_id,kind,day`);
	for (let i = 0; i < candidates.rows.length; i += 5) {
		await Promise.all(
			candidates.rows.slice(i, i + 5).map(async (row) => {
				const { user_id, course, day, kind } = row;
				const text =
					kind === 'exam'
						? `Your ${course} target date is ${day}. Want to pick one topic to review?`
						: `You have ${course} practice on today's plan. Want to get started?`;
				await deliver(String(user_id), { key: `pip:${kind}:${day}:${course}`, text }).catch(() =>
					logger.warn('Dickie scheduled suggestion failed')
				);
			})
		);
	}
	return candidates.rows.length;
}
