import type { GeneratedQuestion } from '#lib/question-bank/mcq/types.js';

export type QualityVerdict = 'good' | 'bad';
export type FeedbackType = 'answer_incorrect' | 'question_unclear' | 'explanation_unclear';

export interface FeedbackSummary {
	answerIncorrect: number;
	questionUnclear: number;
	explanationUnclear: number;
	uniqueReporters: number;
	priority: 'none' | 'normal' | 'high';
}

export interface QualityReportItem {
	questionId: string;
	kind: 'mcq' | 'frq';
	course?: string | null;
	unit?: string | null;
	answerIncorrect: number;
	questionUnclear: number;
	explanationUnclear: number;
	uniqueReporters: number;
}

export interface QualityLookupResult {
	questionId: string;
	kind: 'mcq' | 'frq';
	course?: string | null;
	unit?: string | null;
	active: boolean;
	finalVerdict: QualityVerdict | null;
	notes: string | null;
	mcq?: GeneratedQuestion | null;
	frqPrompt?: string | null;
	answerIncorrect: number;
	questionUnclear: number;
	explanationUnclear: number;
	uniqueReporters: number;
}

export interface QualityDashboardSnapshot {
	counts: {
		good: number;
		bad: number;
	};
	unlabeledReports: QualityReportItem[];
}
