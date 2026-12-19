const BIN_WIDTH = 6;
const MAX_DEPTH = 16;

export function settleSnow(depths: Float32Array, bin: number, amount: number) {
	const start = Math.max(0, bin - 2);
	const end = Math.min(depths.length - 1, bin + 2);
	let lowest = bin;
	for (let i = start; i <= end; i++) {
		if (depths[i] < depths[lowest]) lowest = i;
	}
	depths[lowest] = Math.min(MAX_DEPTH, depths[lowest] + amount);
}

export function heroSnow(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d');
	const hero = canvas.parentElement;
	if (!ctx || !hero) return;

	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	const root = document.documentElement;
	const flakes: { x: number; y: number; speed: number; radius: number; phase: number }[] = [];
	let depths = new Float32Array(0);
	let frame = 0;
	let previous = 0;
	let width = 0;
	let height = 0;
	let cardX = 0;
	let cardY = 0;
	let cardWidth = 0;
	let active = false;

	function measure() {
		if (!active || !hero || !ctx) return;
		const bounds = hero.getBoundingClientRect();
		const card = hero.querySelector('[data-snow-surface]')?.getBoundingClientRect();
		width = bounds.width;
		height = bounds.height;
		cardX = card ? card.left - bounds.left : 0;
		cardY = card ? card.top - bounds.top : 0;
		cardWidth = card?.width ?? 0;
		const bins = Math.ceil(cardWidth / BIN_WIDTH);
		if (bins !== depths.length) depths = new Float32Array(bins);
		const scale = Math.min(devicePixelRatio, 2);
		canvas.width = Math.ceil(width * scale);
		canvas.height = Math.ceil(height * scale);
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
	}

	function animate(now: number) {
		if (!ctx) return;
		const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
		previous = now;
		const count = Math.min(380, Math.max(100, Math.round((width * height) / 3500)));
		flakes.length = Math.min(flakes.length, count);
		while (flakes.length < count) {
			flakes.push({
				x: Math.random() * width,
				y: -Math.random() * height * 0.5,
				speed: 65 + Math.random() * 105,
				radius: 1 + Math.random() * 2.3,
				phase: Math.random() * Math.PI * 2
			});
		}

		ctx.clearRect(0, 0, width, height);
		ctx.fillStyle = '#fff';
		ctx.beginPath();
		for (const flake of flakes) {
			const oldBottom = flake.y + flake.radius;
			flake.x = (flake.x + (12 + 25 * Math.sin(now / 900 + flake.phase)) * dt + width) % width;
			flake.y += flake.speed * dt;
			const bin = Math.floor((flake.x - cardX) / BIN_WIDTH);
			const surface = cardY - (depths[bin] ?? 0);
			const landed =
				flake.x >= cardX &&
				flake.x < cardX + cardWidth &&
				oldBottom <= surface &&
				flake.y + flake.radius >= surface;
			if (landed) settleSnow(depths, bin, flake.radius * 0.65);
			if (landed || flake.y > height + flake.radius) {
				flake.x = Math.random() * width;
				flake.y = -10 - Math.random() * 45;
			}
			ctx.moveTo(flake.x + flake.radius, flake.y);
			ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
		}
		ctx.fill();

		ctx.beginPath();
		ctx.moveTo(cardX, cardY + 1);
		for (let i = 0; i < depths.length; i++) {
			ctx.lineTo(cardX + Math.min((i + 0.5) * BIN_WIDTH, cardWidth), cardY - depths[i]);
		}
		ctx.lineTo(cardX + cardWidth, cardY + 1);
		ctx.fill();
		frame = requestAnimationFrame(animate);
	}

	function sync() {
		const enabled = root.dataset.theme === 'christmas' && !motion.matches;
		if (enabled === active) return;
		active = enabled;
		if (active) {
			measure();
			frame = requestAnimationFrame(animate);
		} else {
			cancelAnimationFrame(frame);
			previous = 0;
			flakes.length = 0;
			depths.fill(0);
			canvas.width = 0;
		}
	}

	const themeObserver = new MutationObserver(sync);
	themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
	const resizeObserver = new ResizeObserver(measure);
	resizeObserver.observe(hero);
	const card = hero.querySelector('[data-snow-surface]');
	if (card) resizeObserver.observe(card);
	motion.addEventListener('change', sync);
	sync();

	return {
		destroy() {
			cancelAnimationFrame(frame);
			themeObserver.disconnect();
			resizeObserver.disconnect();
			motion.removeEventListener('change', sync);
		}
	};
}
