// Serve only a fixed runner. The generated document is sent over a private port
// after the frame has loaded with its own opaque origin and response policy.
const runner = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<script>
if (parent !== window) {
	const channel = new MessageChannel();
	const port = channel.port1;
	port.onmessage = ({ data }) => {
		port.onmessage = null;
		if (typeof data !== 'string' || data.length > 80000) return;
		const doc = new DOMParser().parseFromString(data, 'text/html');
		const scripts = Array.from(doc.querySelectorAll('script'));
		for (const script of scripts) script.remove();
		doc.querySelectorAll('meta, base, link, iframe, object, embed').forEach(node => node.remove());
		document.head.replaceChildren(...doc.head.childNodes);
		document.body.replaceChildren(...doc.body.childNodes);
		const style = document.createElement('style');
		style.textContent = 'html,body{margin:0;height:auto;min-height:0}body{padding:10px;box-sizing:border-box;font-family:system-ui,sans-serif}canvas,svg{max-width:100%}';
		document.head.prepend(style);
		window.addEventListener('error', () => port.postMessage('error'), { once: true });
		for (const script of scripts) {
			const executable = document.createElement('script');
			executable.textContent = script.textContent;
			document.body.append(executable);
		}
		new ResizeObserver(() => port.postMessage(document.body.offsetHeight)).observe(document.body);
	};
	parent.postMessage('dickie-simulation-ready', '*', [channel.port2]);
}
</script></body></html>`;

export function GET() {
	return new Response(runner, {
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Content-Security-Policy':
				"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
			'Referrer-Policy': 'no-referrer',
			'X-Robots-Tag': 'noindex'
		}
	});
}
