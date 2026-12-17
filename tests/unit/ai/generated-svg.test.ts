import { describe, expect, it } from 'vitest';
import { sanitizeGeneratedSvg } from '#lib/diagrams/svg.server.js';
import { validateExamfigDiagram } from '#lib/diagrams/validation.server.js';

const svg =
	'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"><text x="20" y="30">Rate &amp; time</text></svg>';

describe('generated SVG safety', () => {
	it('sanitizes and validates a standalone diagram', () => {
		const result = sanitizeGeneratedSvg(svg);
		expect(
			validateExamfigDiagram({
				type: 'svg',
				diagramType: 'data-plot',
				accessibleDescription: 'A graph.',
				...result
			})
		).toMatchObject({ valid: true });
	});
	it.each(['sub', 'super', '-0.5em', '30%'])('preserves a safe baseline shift: %s', (shift) => {
		const input = svg.replace('Rate &amp; time', `H<tspan baseline-shift="${shift}">2</tspan>O`);
		const result = sanitizeGeneratedSvg(input);
		expect(result.svg).toContain(`baseline-shift="${shift}"`);
		expect(
			validateExamfigDiagram({
				type: 'svg',
				diagramType: 'data-plot',
				accessibleDescription: 'A label.',
				...result
			})
		).toMatchObject({ valid: true });
	});
	it.each([
		svg.replace('<text ', '<script '),
		svg.replace('x="20"', 'onload="alert(1)"'),
		svg.replace('x="20"', 'fill="url(https://example.com/x)"'),
		svg.replace('x="20"', 'baseline-shift="url(https://example.com/x)"'),
		'<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + svg,
		svg.replace('</text>', ''),
		svg.replace('width="400"', 'width="0"')
	])('rejects unsafe or malformed SVG', (value) => {
		expect(() => sanitizeGeneratedSvg(value)).toThrow();
	});
});
