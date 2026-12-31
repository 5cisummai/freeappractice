export function flagDeployment(label: string | undefined, hostname: string | undefined) {
	return label?.trim() || (hostname === 'v2.freeappractice.org' ? 'v2' : 'prod');
}

export const deploymentKeys = [
	'preview-beta',
	'supporter-code-only',
	'live-quizzes',
	'frq-practice',
	'full-length-exams',
	'stimulus-questions'
] as const;
