import { SaxesParser } from 'saxes';

const elements = new Set([
	'svg',
	'g',
	'title',
	'desc',
	'path',
	'rect',
	'circle',
	'ellipse',
	'line',
	'polyline',
	'polygon',
	'text',
	'tspan',
	'defs',
	'marker',
	'clipPath'
]);
const attributes = new Set([
	'xmlns',
	'viewBox',
	'width',
	'height',
	'x',
	'y',
	'x1',
	'x2',
	'y1',
	'y2',
	'cx',
	'cy',
	'r',
	'rx',
	'ry',
	'd',
	'points',
	'fill',
	'fill-opacity',
	'fill-rule',
	'stroke',
	'stroke-width',
	'stroke-dasharray',
	'stroke-linecap',
	'stroke-linejoin',
	'stroke-opacity',
	'opacity',
	'transform',
	'font-family',
	'font-size',
	'font-weight',
	'font-style',
	'text-anchor',
	'dominant-baseline',
	'baseline-shift',
	'dx',
	'dy',
	'id',
	'marker-start',
	'marker-end',
	'markerWidth',
	'markerHeight',
	'refX',
	'refY',
	'orient',
	'clip-path',
	'role',
	'aria-label'
]);
const escape = (value: string) =>
	value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');

/** Parse and rebuild a small, self-contained SVG subset. Unsafe markup fails closed. */
export function sanitizeGeneratedSvg(input: string): {
	svg: string;
	width: number;
	height: number;
} {
	if (new TextEncoder().encode(input).length > 100_000)
		throw new Error('SVG exceeds the size limit.');
	const parser = new SaxesParser({ xmlns: false });
	let output = '';
	let depth = 0;
	let roots = 0;
	let width = 0;
	let height = 0;
	parser.on('doctype', () => {
		throw new Error('SVG doctypes are not allowed.');
	});
	parser.on('processinginstruction', () => {
		throw new Error('SVG processing instructions are not allowed.');
	});
	parser.on('opentag', (tag) => {
		if (
			!elements.has(tag.name) ||
			(depth === 0 && tag.name !== 'svg') ||
			(depth > 0 && tag.name === 'svg')
		)
			throw new Error(`Unsupported SVG element: ${tag.name}`);
		if (depth++ === 0) {
			roots++;
			const viewBox = String(tag.attributes.viewBox ?? '')
				.trim()
				.split(/[\s,]+/)
				.map(Number);
			width = Number(tag.attributes.width);
			height = Number(tag.attributes.height);
			if (
				tag.attributes.xmlns !== 'http://www.w3.org/2000/svg' ||
				viewBox.length !== 4 ||
				viewBox.some((n) => !Number.isFinite(n)) ||
				viewBox[2] <= 0 ||
				viewBox[3] <= 0 ||
				!Number.isFinite(width) ||
				!Number.isFinite(height) ||
				width <= 0 ||
				height <= 0 ||
				width > 4096 ||
				height > 4096
			)
				throw new Error('SVG must have valid width, height and viewBox.');
		}
		output += `<${tag.name}`;
		for (const [name, raw] of Object.entries(tag.attributes)) {
			const value = String(raw);
			if (
				!attributes.has(name) ||
				value.includes('\\') ||
				Array.from(value).some((character) => character.charCodeAt(0) < 32) ||
				(name === 'baseline-shift' &&
					!/^(?:baseline|sub|super|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:%|px|em|ex)?)$/.test(value)) ||
				(/url\s*\(/i.test(value) && !/^url\(#[A-Za-z_][\w.-]*\)$/.test(value)) ||
				(name === 'xmlns' && value !== 'http://www.w3.org/2000/svg')
			)
				throw new Error(`Unsupported SVG attribute: ${name}`);
			output += ` ${name}="${escape(value)}"`;
		}
		output += '>';
	});
	parser.on('text', (text) => {
		if (depth > 0) output += escape(text);
		else if (text.trim()) throw new Error('Text outside SVG root.');
	});
	parser.on('closetag', (tag) => {
		output += `</${tag.name}>`;
		depth--;
	});
	parser.write(input).close();
	if (roots !== 1 || depth !== 0) throw new Error('SVG must have one root.');
	return { svg: output, width, height };
}
