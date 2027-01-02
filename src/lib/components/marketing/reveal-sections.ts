export function revealSections(container: HTMLElement) {
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	if (reducedMotion.matches || !('IntersectionObserver' in window)) return;

	const observer = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			if (!entry.isIntersecting) continue;
			observer.unobserve(entry.target);
			if (reducedMotion.matches) continue;

			const section = entry.target;
			const demo = section.querySelector(':scope > .grid');
			const intro = section.firstElementChild;
			if (demo && intro && intro !== demo) {
				reveal(intro);
				reveal(demo, 80);
			} else {
				reveal(section);
			}
		}
	});

	function reveal(element: Element, delay = 0) {
		element.animate(
			[
				{ opacity: 0, transform: 'translateY(12px)' },
				{ opacity: 1, transform: 'translateY(0)' }
			],
			{ duration: 500, delay, fill: 'backwards', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
		);
	}

	for (const section of container.querySelectorAll('section')) {
		if (
			!section.parentElement?.closest('section') &&
			section.getBoundingClientRect().top >= window.innerHeight
		) {
			observer.observe(section);
		}
	}

	return () => observer.disconnect();
}
