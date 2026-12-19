// Play once when the example comes into view. Keep the final frame for reduced motion.
export function demoSequence(advance: (step: number) => void) {
	return (node: HTMLElement) => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		advance(0);
		const timers: number[] = [];
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				observer.disconnect();
				for (const [i, delay] of [650, 1550, 2600].entries()) {
					timers.push(window.setTimeout(() => advance(i + 1), delay));
				}
			},
			{ threshold: 0.4 }
		);
		observer.observe(node);
		return () => {
			observer.disconnect();
			timers.forEach((timer) => window.clearTimeout(timer));
		};
	};
}
