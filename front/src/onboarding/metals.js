// Les métaux des niveaux : des couleurs de matière, les mêmes en thème clair et sombre (elles ne viennent donc pas du thème).
// `light`, `base`, `dark` : du reflet à l'ombre ; `ink` : le chiffre gravé, `glint` : son rehaut.
export const METALS = {
  iron: {
    name: 'Fer',
    light: '#c3c8cd',
    base: '#7d848c',
    dark: '#4b5158',
    ink: '#ffffff',
    glint: 'rgba(0, 0, 0, 0.55)',
  },
  bronze: {
    name: 'Bronze',
    light: '#ffd4ac',
    base: '#c9814a',
    dark: '#8a4f26',
    ink: '#fff6ee',
    glint: 'rgba(60, 25, 5, 0.65)',
  },
  silver: {
    name: 'Argent',
    light: '#ffffff',
    base: '#c7d0da',
    dark: '#8995a3',
    ink: '#252d37',
    glint: 'rgba(255, 255, 255, 0.75)',
  },
  gold: {
    name: 'Or',
    light: '#fff6bf',
    base: '#f2c545',
    dark: '#b7851a',
    ink: '#4a3200',
    glint: 'rgba(255, 248, 205, 0.8)',
  },
  platinum: {
    name: 'Platine',
    light: '#f6fbf7',
    base: '#c3d3c8',
    dark: '#889e91',
    ink: '#22352b',
    glint: 'rgba(255, 255, 255, 0.8)',
  },
  diamond: {
    name: 'Diamant',
    light: '#ffffff',
    base: '#a5e8fa',
    dark: '#55abd6',
    ink: '#0a3450',
    glint: 'rgba(255, 255, 255, 0.85)',
  },
};

/** Les variables CSS d'un métal (`--metal-light`...), à poser sur un élément */
export const metalVars = (key) => {
  const { light, base, dark, ink, glint } = METALS[key];
  return {
    '--metal-light': light,
    '--metal-base': base,
    '--metal-dark': dark,
    '--metal-ink': ink,
    '--metal-glint': glint,
  };
};
