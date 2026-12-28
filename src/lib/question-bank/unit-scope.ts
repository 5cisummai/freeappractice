import type { UnifiedUnit } from '#lib/catalog/courses.js';

/** The catalog stores shared unit boundaries under mcq, including for written practice. */
export function buildUnitScope(unit: UnifiedUnit): string {
	const { keywords, constraints } = unit.generation.mcq;
	return [
		unit.official.description && `Unit description: ${unit.official.description}`,
		keywords.length && `Unit keywords: ${keywords.join('; ')}`,
		constraints.length && `Unit constraints: ${constraints.join('; ')}`,
		'Test only concepts within these unit boundaries and the listed subtopics. Apply the constraints even when a topic title is broader. A related discipline may supply context, but answering must require reasoning in the requested AP course.',
		'Unit scope takes priority over course-wide examples and variety. If necessary, revisit an in-scope concept with a new scenario instead of introducing outside material.'
	]
		.filter(Boolean)
		.join('\n');
}
