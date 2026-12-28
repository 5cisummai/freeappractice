type Celebration = 'correct' | 'stars' | 'quiz' | 'perfect' | 'goal' | 'streak' | 'upgrade';

export async function celebrate(kind: Celebration, target?: Element | null) {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
	const rect = target?.getBoundingClientRect();
	try {
		const { default: fire } = await import('canvas-confetti');
		if (document.hidden) return;
		const base = {
			disableForReducedMotion: true,
			zIndex: 1000,
			ticks: 66,
			scalar: 0.75,
			colors: ['#34d399', '#818cf8', '#fbbf24', '#38bdf8', '#f472b6']
		};
		if (kind === 'correct' || kind === 'stars' || kind === 'streak') {
			const small = kind === 'correct';
			const origin = rect
				? {
						x: (rect.left + Math.min(30, rect.width / 2)) / innerWidth,
						y: (rect.top + rect.height / 2) / innerHeight
					}
				: { x: 0.5, y: 0.45 };
			void fire({
				...base,
				origin,
				spread: 360,
				gravity: 0.45,
				startVelocity: small ? 8 : 16,
				ticks: small ? 34 : 50,
				particleCount: small ? 7 : 16,
				colors: small ? ['#34d399', '#fbbf24'] : base.colors,
				shapes: kind === 'streak' ? [fire.shapeFromText({ text: '🔥', scalar: 1.4 })] : ['star'],
				scalar: kind === 'streak' ? 1.4 : small ? 0.6 : 0.9
			});
		} else if (kind === 'quiz') {
			void fire({
				...base,
				particleCount: 32,
				spread: 78,
				startVelocity: 30,
				origin: { x: 0.5, y: 0.65 }
			});
		} else {
			const perfect = kind === 'perfect';
			for (const left of [true, false]) {
				void fire({
					...base,
					particleCount: 24,
					spread: perfect ? 360 : 60,
					startVelocity: perfect ? 20 : 38,
					angle: left ? 55 : 125,
					origin: { x: left ? 0.15 : 0.85, y: perfect ? 0.32 : 0.72 }
				});
			}
		}
	} catch {
		// Optional animation must never interrupt grading or billing.
	}
}
