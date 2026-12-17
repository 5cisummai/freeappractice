import { sanitizeGeneratedSvg } from '#lib/diagrams/svg.server.js';
import { renderExamfigDiagram } from '#lib/diagrams/examfig.js';

export type { ExamfigDiagramSpec } from '#lib/diagrams/examfig.js';

export type ExamfigValidationResult =
	{ valid: true; warnings: string[]; renderedBytes: number } | { valid: false; errors: string[] };

/** Validate a semantic DiagramSpec by rendering it through the SSR-safe examfig runtime. */
export function validateExamfigDiagram(input: unknown): ExamfigValidationResult {
	if (
		input &&
		typeof input === 'object' &&
		!Array.isArray(input) &&
		(input as Record<string, unknown>).type === 'svg'
	) {
		const spec = input as Record<string, unknown>;
		if (
			typeof spec.svg !== 'string' ||
			typeof spec.accessibleDescription !== 'string' ||
			!spec.accessibleDescription.trim() ||
			typeof spec.diagramType !== 'string' ||
			!spec.diagramType.trim()
		)
			return { valid: false, errors: ['SVG diagram is missing required fields.'] };
		try {
			const sanitized = sanitizeGeneratedSvg(spec.svg);
			if (
				sanitized.svg !== spec.svg ||
				sanitized.width !== spec.width ||
				sanitized.height !== spec.height
			)
				return {
					valid: false,
					errors: ['SVG diagram must be sanitized and have matching dimensions.']
				};
			return {
				valid: true,
				warnings: [],
				renderedBytes: new TextEncoder().encode(spec.svg).length
			};
		} catch (error) {
			return { valid: false, errors: [error instanceof Error ? error.message : 'Invalid SVG.'] };
		}
	}
	const result = renderExamfigDiagram(input);
	if (!result.valid) return result;
	return {
		valid: true,
		warnings: result.warnings,
		renderedBytes: result.renderedBytes
	};
}
