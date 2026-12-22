import { sanitizeGeneratedSvg } from '#lib/diagrams/svg.server.js';
import {
	lessonDocumentSchema,
	type LessonDocument,
	type LessonSource
} from './schema.js';
import { LessonValidationError } from './errors.js';

/** Sanitize diagram SVGs and drop widgets when Dickie authors the document. */
export function normalizeLessonDocument(
	document: LessonDocument,
	source: LessonSource
): LessonDocument {
	const parsed = lessonDocumentSchema.parse(document);
	const blocks = parsed.blocks.map((block) => {
		let next: typeof block = block;
		if (source === 'pip' && 'widget' in block && block.widget !== undefined) {
			const { widget: _widget, ...rest } = block;
			next = rest;
		}

		if (next.type !== 'diagram') return next;
		try {
			const { svg } = sanitizeGeneratedSvg(next.svg);
			return { ...next, svg };
		} catch (error) {
			throw new LessonValidationError(
				error instanceof Error ? error.message : 'Invalid diagram SVG'
			);
		}
	});
	return { ...parsed, blocks };
}
