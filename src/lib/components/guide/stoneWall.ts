export const WALL_WIDTH = 0.78;
export const WALL_HEIGHT = 0.8;
export const WALL_Y = -0.18;

export type Point2D = [number, number];

export interface StoneCell {
	points: Point2D[];
	center: Point2D;
	seed: number;
}

export function seededRandom(seed: number): () => number {
	return () => {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}

function fracture(): StoneCell[] {
	const rand = seededRandom(307);
	const seeds: Point2D[] = [];

	while (seeds.length < 26) {
		const p: Point2D = [(rand() - 0.5) * WALL_WIDTH, (rand() - 0.5) * WALL_HEIGHT];
		if (seeds.every((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) > 0.072)) {
			seeds.push(p);
		}
	}

	return seeds.map((seed, index) => {
		let polygon: Point2D[] = [
			[-0.39, -0.4],
			[0.39, -0.4],
			[0.39, 0.4],
			[-0.39, 0.4]
		];

		for (const other of seeds) {
			if (other === seed) continue;
			const nx = other[0] - seed[0];
			const ny = other[1] - seed[1];
			const limit = (other[0] ** 2 + other[1] ** 2 - seed[0] ** 2 - seed[1] ** 2) / 2;
			const next: Point2D[] = [];

			for (let i = 0; i < polygon.length; i++) {
				const a = polygon[i];
				const b = polygon[(i + 1) % polygon.length];
				const da = a[0] * nx + a[1] * ny - limit;
				const db = b[0] * nx + b[1] * ny - limit;

				if (da <= 1e-8) {
					next.push(a);
				}
				if (da < 0 !== db < 0) {
					const t = da / (da - db);
					next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
				}
			}

			polygon = next;
		}

		const cx = polygon.reduce((sum, point) => sum + point[0], 0) / polygon.length;
		const cy = polygon.reduce((sum, point) => sum + point[1], 0) / polygon.length;

		return {
			points: polygon,
			center: [cx, cy],
			seed: index
		};
	});
}

export const stoneCells: StoneCell[] = fracture();

export function stonePath(cell: StoneCell): string {
	return (
		cell.points
			.map(
				([x, y], index) =>
					`${index ? 'L' : 'M'}${(x / WALL_WIDTH + 0.5) * 156},${(0.5 - y / WALL_HEIGHT) * 160}`
			)
			.join(' ') + 'Z'
	);
}
