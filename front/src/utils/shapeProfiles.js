import { SHAPE_KINDS, shapeGeometry } from '@/utils/artShapes.js';

/*
 * Profils polaires des formes du projet (`artShapes.js`) : pour chaque forme, `PROFILE_POINTS` rayons régulièrement répartis
 * autour du centre, le plus grand valant 1. Deux profils s'interpolent terme à terme : c'est ce qui permet de faire passer
 * un point d'une forme à une autre (canvas, sans DOM par point). Calculés une fois, à la demande, depuis le même tracé que
 * les formes SVG (`shapeGeometry`), donc toujours d'accord avec elles.
 */
export const PROFILE_POINTS = 24;
const SAMPLES = 240;

let profiles = null;

const profileOf = (kind) => {
  const { r, d } = shapeGeometry(kind, { size: 100 });
  if (r !== null) return new Float32Array(PROFILE_POINTS).fill(1);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const total = path.getTotalLength();
  const radii = new Float32Array(PROFILE_POINTS);
  const step = (Math.PI * 2) / PROFILE_POINTS;
  // Chaque échantillon du contour compte pour le rayon dont l'angle est le plus proche (le plus grand l'emporte)
  for (let i = 0; i < SAMPLES; i++) {
    const { x, y } = path.getPointAtLength((total * i) / SAMPLES);
    const angle = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2);
    const bin = Math.round(angle / step) % PROFILE_POINTS;
    radii[bin] = Math.max(radii[bin], Math.hypot(x, y));
  }
  // Un angle sans échantillon prend son voisin de gauche (cas rare des côtés très longs)
  for (let i = 0; i < PROFILE_POINTS; i++) if (!radii[i]) radii[i] = radii[(i + PROFILE_POINTS - 1) % PROFILE_POINTS];
  const max = Math.max(...radii);
  return radii.map((value) => value / max);
};

/** Les profils de toutes les formes, par nom (`SHAPE_KINDS`) */
export const getShapeProfiles = () => {
  if (!profiles) profiles = Object.fromEntries(SHAPE_KINDS.map((kind) => [kind, profileOf(kind)]));
  return profiles;
};
