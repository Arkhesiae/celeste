// Répartition des soldes d'un centre : des tranches (la proportion réelle des membres) et une courbe lissée de ces mêmes soldes.

const MAX_BINS = 50;
const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
const CURVE_POINTS = 96;

/**
 * `distribution` : `[{ value, count }]` trié. Rend `{ bins, curve, from, to, top }` : `from` / `to` bornent l'axe des soldes,
 * `top` est la plus haute proportion dessinée, `curve` des points `[solde, proportion par tranche]`.
 * La courbe est une somme de cloches de Gauss, une par membre : elle lisse les tranches sans supposer que les soldes suivent une loi normale.
 */
export function pointsDistribution(distribution) {
  const total = distribution.reduce((sum, { count }) => sum + count, 0);
  const min = distribution[0].value;
  const max = distribution.at(-1).value;
  const width = STEPS.find((step) => (max - min) / step < MAX_BINS - 1) ?? Math.ceil((max - min) / (MAX_BINS - 1));

  const counts = new Map();
  for (const { value, count } of distribution) {
    const start = Math.floor(value / width) * width;
    counts.set(start, (counts.get(start) ?? 0) + count);
  }

  // Largeur des cloches : règle de Silverman, jamais plus fine qu'une tranche
  const mean = distribution.reduce((sum, { value, count }) => sum + value * count, 0) / total;
  const variance = distribution.reduce((sum, { value, count }) => sum + count * (value - mean) ** 2, 0) / total;
  const bandwidth = Math.max(1.06 * Math.sqrt(variance) * total ** -0.2, width * 0.8);

  // Une tranche couvre les soldes entiers `start` à `start + width - 1` : elle va d'un demi-point avant au demi-point après
  const from = Math.floor(min / width) * width - 0.5 - 2 * bandwidth;
  const to = (Math.floor(max / width) + 1) * width - 0.5 + 2 * bandwidth;

  const bins = [...counts].map(([start, count]) => ({
    start,
    end: start + width - 1,
    from: start - 0.5,
    to: start - 0.5 + width,
    count,
    share: count / total,
  }));

  const curve = Array.from({ length: CURVE_POINTS + 1 }, (_, index) => {
    const x = from + ((to - from) * index) / CURVE_POINTS;
    const density = distribution.reduce(
      (sum, { value, count }) => sum + count * Math.exp(-0.5 * ((x - value) / bandwidth) ** 2),
      0,
    ) / (total * bandwidth * Math.sqrt(2 * Math.PI));
    return [x, density * width];
  });

  const top = Math.max(...bins.map((bin) => bin.share), ...curve.map(([, share]) => share));

  return { bins, curve, from, to, top };
}
