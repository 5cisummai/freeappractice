import { gateway } from '#lib/server/gateway.server.js';
import { ToolLoopAgent, type ToolSet } from 'ai';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { sanitizeGeneratedSvg } from '#lib/diagrams/svg.server.js';
import { logger } from '#lib/server/logger.js';

export const SVG_GENERATION_MODEL = 'openai/gpt-6.1-terra';

const inputSchema = z.object({
	description: z
		.string()
		.trim()
		.min(1)
		.max(5000)
		.describe(
			'Complete visual description, including all labels, units, values and relationships needed to answer the question.'
		),
	accessibleDescription: z
		.string()
		.trim()
		.min(1)
		.max(1000)
		.describe('Concise accessible description of the diagram.'),
	diagramType: z
		.string()
		.trim()
		.min(1)
		.max(100)
		.describe('The applicable course diagram type from the allowed list.')
});

/** Each generation gets its own registry; the model selects a reference, never writes SVG into JSON. */
export function createSvgTools(allowedTypes: string[]) {
	const diagrams = new Map<string, Record<string, unknown>>();
	const tools = {
		describe_svg: {
			description:
				'Generate a diagram from a detailed description. Return the resulting diagram reference in the diagram field.',
			inputSchema,
			execute: async ({
				description,
				accessibleDescription,
				diagramType
			}: z.infer<typeof inputSchema>) => {
				if (diagramType === 'table' || !allowedTypes.includes(diagramType))
					return { error: 'Diagram type is not allowed for this course.' };
				try {
					const agent = new ToolLoopAgent({
						model: gateway(SVG_GENERATION_MODEL),
						instructions:
							'Create a standalone, original AP exam-style SVG. Return only SVG markup, no Markdown. Use a white background, clear black lines, legible non-overlapping labels, accurate axes, units and values. Include the SVG namespace and numeric width, height and viewBox. Do not include an XML declaration. Use only basic SVG shapes and text; no CSS, scripts, external resources, images, links, or foreignObject. Escape XML characters. Do not draw tables.',
						providerOptions: {
							openai: { reasoningEffort: 'low', promptCacheOptions: { mode: 'explicit' } },
							gateway: { only: ['openai'] }
						}
					});
					const result = await agent.generate({ prompt: description });
					const { svg, width, height } = sanitizeGeneratedSvg(result.text.trim());
					const reference = randomUUID();
					diagrams.set(reference, {
						type: 'svg',
						diagramType,
						accessibleDescription,
						svg,
						width,
						height
					});
					return { reference };
				} catch (error) {
					logger.warn('[ai] SVG generation failed', { model: SVG_GENERATION_MODEL, error });
					return {
						error: 'SVG generation failed. Choose a text-only question or try a different diagram.'
					};
				}
			}
		}
	} satisfies ToolSet;
	return { tools, resolve: (reference: string) => diagrams.get(reference) };
}
