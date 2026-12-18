export const STANDALONE_SVG_DIAGRAM_TYPES = [
	'function-graph',
	'slope-field',
	'data-plot',
	'geometry-diagram',
	'number-line',
	'probability-diagram',
	'map',
	'timeline',
	'flowchart',
	'tree-diagram',
	'network-diagram',
	'robot-grid',
	'process-diagram',
	'concept-diagram',
	'anatomy-diagram',
	'cross-section',
	'experimental-setup',
	'particle-diagram',
	'molecular-structure',
	'apparatus-schematic',
	'free-body',
	'inclined-plane',
	'circuit',
	'field-map',
	'motion-map',
	'vector-scene',
	'wave-diagram',
	'ray-diagram'
];

export const SVG_DIAGRAM_INSTRUCTIONS = `
DIAGRAMS:
- Use Markdown in the question or stimulus text for content it can represent clearly, such as tables, lists, and formatted text. Use LaTeX for mathematical and scientific notation.
- Use an SVG for visual content that needs a diagram, such as a graph, scientific illustration, or spatial relationship; do not turn Markdown content into an image.
- When a diagram materially improves the question, call describe_svg with a complete, self-contained description of the visual, including exact labels, units, values and relationships.
- The tool returns a reference. Put that exact reference in the diagram field. Do not write SVG or JSON into that field.
- For tables, use Markdown pipe tables in the question or stimulus text, not a diagram.
- If no diagram is useful, return null for the diagram field.
`;
