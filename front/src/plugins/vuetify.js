/**
 * plugins/vuetify.js
 *
 * Framework documentation: https://vuetifyjs.com`
 */

// Styles

import 'vuetify/styles';
import { md3 } from 'vuetify/blueprints';

import substitution_accepted_accepter from '@/assets/customIcons/demands/substitution_accepted_accepter.svg?component';
import substitution_accepted_poster from '@/assets/customIcons/demands/substitution_accepted_poster.svg?component';
import substitution_pending from '@/assets/customIcons/demands/substitution_pending.svg?component';
import switch_accepted_accepter from '@/assets/customIcons/demands/switch_accepted_accepter.svg?component';
import switch_accepted_poster from '@/assets/customIcons/demands/switch_accepted_poster.svg?component';
import switch_pending from '@/assets/customIcons/demands/switch_pending.svg?component';
import hybrid_accepted_as_substitution_accepter from '@/assets/customIcons/demands/hybrid_accepted_as_substitution_accepter.svg?component';
import hybrid_accepted_as_substitution_poster from '@/assets/customIcons/demands/hybrid_accepted_as_substitution_poster.svg?component';
import hybrid_accepted_as_switch_accepter from '@/assets/customIcons/demands/hybrid_accepted_as_switch_accepter.svg?component';
import hybrid_accepted_as_switch_poster from '@/assets/customIcons/demands/hybrid_accepted_as_switch_poster.svg?component';
import hybrid_pending from '@/assets/customIcons/demands/hybrid_pending.svg?component';

import { aliases } from 'vuetify/iconsets/mdi';
import { mdiSvg } from './mdiSvgIcons.js';
// Composables
import { createVuetify } from 'vuetify';
import { fr } from 'vuetify/locale';

const darkTheme = {
  dark: true,
  colors: {
    // Jours d'affectation du calendrier : congé, et toutes les autres affectations (une seule teinte)
    leave: '#7fd1e8',
    onLeave: '#00363f',
    entry: '#f2c46d',
    onEntry: '#3f2e00',
    permutation: '#dcffbc',
    onPermutation: '#5c2a65',
    primary: '#b4b3f5',
    surfaceTint: '#b4b3f5',
    onPrimary: '#251141',
    primaryContainer: '#4d3d7c',
    onPrimaryContainer: '#e9ddff',
    secondary: '#e2ff6e',
    onSecondary: '#2b3400',
    secondaryContainer: '#404d00',
    onSecondaryContainer: '#dcf56a',
    tertiary: '#C2C4EB',
    onTertiary: '#2B2E4D',
    tertiaryContainer: '#414465',
    onTertiaryContainer: '#E0E0FF',
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
    background: '#0F1416',
    onBackground: '#DEE3E6',
    surface: '#161c1d',
    onSurface: '#DEE3E5',
    surfaceVariant: '#40484C',
    onSurfaceVariant: '#C0C8CC',
    outline: '#8A9296',
    outlineVariant: '#40484C',
    shadow: '#000000',
    scrim: '#000000',
    inverseSurface: '#DEE3E5',
    inverseOnSurface: '#2B3133',
    inversePrimary: '#675496',
    primaryFixed: '#e9ddff',
    onPrimaryFixed: '#22104d',
    primaryFixedDim: '#cdbdff',
    onPrimaryFixedVariant: '#4d3d7c',
    secondaryFixed: '#b4f0ec',
    onSecondaryFixed: '#00201f',
    secondaryFixedDim: '#6ed4cf',
    onSecondaryFixedVariant: '#00504d',
    tertiaryFixed: '#E0E0FF',
    onTertiaryFixed: '#161937',
    tertiaryFixedDim: '#C2C4EB',
    onTertiaryFixedVariant: '#414465',
    raised: '#0F1416',
    surfaceDim: '#0E1416',
    surfaceBright: '#343A3C',
    surfaceContainerLowest: '#090F10',
    surfaceContainerLow: '#171D1E',
    surfaceContainer: '#1B2122',
    surfaceContainerHigh: '#252B2C',
    surfaceContainerHighest: '#303637',
    remplacement: '#f6ccfd',
    onRemplacement: '#4e3e64',
    pendingDemand: '#d5b178',
    onPendingDemand: '#412b13',
    acceptedDemand: '#b3ebd7',
    onAcceptedDemand: '#033027',
    toDoDemand: '#4e3e64',
    onToDoDemand: '#f6ccfd',
    pending: '#ffbc66',
    new: '#28adbb',
    done: '#25c060',
    anomalySoft: '#c9a66b',
    success: '#7edb8b',
    onSuccess: '#00391a',
    info: '#9ccaff',
    onInfo: '#00315b',
    warning: '#ffbc66',
    onWarning: '#462a00',
    onNew: '#00201f',
    onDone: '#00210b',
    onPending: '#412b13',
  },
};

const lightTheme = {
    dark: false,
    colors: {
      primary: '#675496',
      surfaceTint: '#675496',
      onPrimary: '#FFFFFF',
      primaryContainer: '#e9ddff',
      onPrimaryContainer: '#22104d',
      secondary: '#6ed4cf',
      onSecondary: '#00201f',
      secondaryContainer: '#b4f0ec',
      onSecondaryContainer: '#00201f',
      tertiary: '#595C7E',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#E0E0FF',
      onTertiaryContainer: '#161937',
      error: '#682b36',
      onError: '#ffffff',
      errorContainer: '#FFDAD6',
      onErrorContainer: '#410002',
      // Élévation positive : plus un conteneur est élevé, plus il est clair. La page est le niveau le plus sombre, le blanc le plus haut :
      // background < surfaceContainerLowest < surfaceContainerLow < surfaceContainer = surface < surfaceContainerHigh < surfaceContainerHighest = raised
      background: '#eaedf0',
      onBackground: '#171C1F',
      surface: '#f4f6f8',
      onSurface: '#171D1E',
      surfaceVariant: '#DCE4E8',
      onSurfaceVariant: '#40484C',
      outline: '#70787C',
      outlineVariant: '#C0C8CC',
      shadow: '#000000',
      scrim: '#000000',
      inverseSurface: '#2B3133',
      inverseOnSurface: '#ECF2F3',
      inversePrimary: '#cdbdff',
      primaryFixed: '#e9ddff',
      onPrimaryFixed: '#22104d',
      primaryFixedDim: '#cdbdff',
      onPrimaryFixedVariant: '#4d3d7c',
      secondaryFixed: '#b4f0ec',
      onSecondaryFixed: '#00201f',
      secondaryFixedDim: '#6ed4cf',
      onSecondaryFixedVariant: '#00504d',
      tertiaryFixed: '#E0E0FF',
      onTertiaryFixed: '#161937',
      tertiaryFixedDim: '#C2C4EB',
      onTertiaryFixedVariant: '#414465',
      // Les tuiles posées sur la page ou dans une fenêtre (en thème sombre, la couleur du fond)
      raised: '#ffffff',
      surfaceDim: '#e2e6e9',
      surfaceBright: '#ffffff',
      surfaceContainerLowest: '#edf0f2',
      surfaceContainerLow: '#f1f3f5',
      surfaceContainer: '#f4f6f8',
      surfaceContainerHigh: '#fafbfc',
      surfaceContainerHighest: '#ffffff',
      leave: '#00799a',
      onLeave: '#ffffff',
      entry: '#8a5a00',
      onEntry: '#ffffff',
      remplacement: '#4e3e64',
      onRemplacement: '#f6ccfd',
      permutation: '#9777a0',
      pendingDemand: '#4d3e25',
      onPendingDemand: '#fff2b2',
      acceptedDemand: '#1c4f3d',
      onAcceptedDemand: '#f3ffbc',
      toDoDemand: '#4e3e64',
      onToDoDemand: '#f6ccfd',
      pending: '#af6200',
      new: '#006874',
      done: '#006d32',
      warning: '#7d5700',
      success: '#006d32',
      onSuccess: '#ffffff',
      info: '#00639b',
      onInfo: '#ffffff',
      onWarning: '#ffffff',
      onNew: '#ffffff',
      onDone: '#ffffff',
      onPending: '#ffffff',
    },
};

// TEMPORARY(christmas-theme): essai d'un thème de Noël, pris à la place du thème sombre (`DARK_THEME_NAME`). Rouge houx, or et sapin ;
// le reste (jours d'affectation, états des demandes...) vient du thème sombre. Pour l'enlever : `DARK_THEME_NAME = 'darkTheme'`,
// puis supprimer ce bloc et l'entrée `christmasTheme`.
const christmasTheme = {
  dark: true,
  colors: {
    ...darkTheme.colors,
    primary: '#f2706b',
    surfaceTint: '#f2706b',
    onPrimary: '#4a0006',
    primaryContainer: '#8c1d26',
    onPrimaryContainer: '#ffdad6',
    secondary: '#f6d365',
    onSecondary: '#3f2e00',
    secondaryContainer: '#6b5617',
    onSecondaryContainer: '#ffe9a3',
    tertiary: '#8fd19e',
    onTertiary: '#003919',
    tertiaryContainer: '#1f5a35',
    onTertiaryContainer: '#aaf0b9',
    inversePrimary: '#b3261e',
    background: '#142b21',
    onBackground: '#e3ece6',
    surface: '#1a352a',
    onSurface: '#e1ebe4',
    surfaceVariant: '#3a4d43',
    onSurfaceVariant: '#c0cec5',
    outline: '#86968c',
    outlineVariant: '#3a4d43',
    raised: '#142b21',
    surfaceDim: '#10241b',
    surfaceBright: '#37503f',
    surfaceContainerLowest: '#0f2118',
    surfaceContainerLow: '#1a3226',
    surfaceContainer: '#1f3a2d',
    surfaceContainerHigh: '#294637',
    surfaceContainerHighest: '#335242',
  },
};

// Son pendant clair : rouge houx, or foncé (lisible sur fond clair) et sapin sur un fond de neige crème
const christmasLightTheme = {
  dark: false,
  colors: {
    ...lightTheme.colors,
    primary: '#b3261e',
    surfaceTint: '#b3261e',
    onPrimary: '#ffffff',
    primaryContainer: '#ffdad6',
    onPrimaryContainer: '#410002',
    secondary: '#8a6d00',
    onSecondary: '#ffffff',
    secondaryContainer: '#ffe9a3',
    onSecondaryContainer: '#261a00',
    tertiary: '#2e6b45',
    onTertiary: '#ffffff',
    tertiaryContainer: '#b3f1c2',
    onTertiaryContainer: '#00210e',
    inversePrimary: '#ffb3ac',
    background: '#f6f3ea',
    onBackground: '#1b1c18',
    surface: '#faf7ee',
    onSurface: '#1b1c18',
    surfaceVariant: '#e4e3d6',
    onSurfaceVariant: '#46483c',
    outline: '#77786a',
    outlineVariant: '#c8c8b8',
    surfaceDim: '#dcdace',
    surfaceBright: '#fbf9f0',
    surfaceContainerLowest: '#ffffff',
    surfaceContainerLow: '#f3f1e6',
    surfaceContainer: '#eeebe0',
    surfaceContainerHigh: '#e8e5da',
    surfaceContainerHighest: '#e2dfd4',
  },
};

/**
 * Vuetify lit les couleurs « sur » sous le nom `on-<couleur>`, le projet les écrit `on<Couleur>` : sans cette traduction, les composants
 * prennent un noir ou un blanc calculé. Ses quelques couleurs en kebab-case sont reprises ici aussi ; `surface-variant` y est la surface
 * inversée de Material 3 (infobulles, notifications).
 */
function withVuetifyColors(theme) {
  const { colors } = theme;
  const onColors = Object.entries(colors)
    .filter(([name]) => /^on[A-Z]/.test(name))
    .map(([name, value]) => [`on-${name[2].toLowerCase()}${name.slice(3)}`, value]);
  return {
    ...theme,
    colors: {
      ...colors,
      ...Object.fromEntries(onColors),
      'surface-variant': colors.inverseSurface,
      'on-surface-variant': colors.inverseOnSurface,
      'surface-bright': colors.surfaceBright,
      'surface-light': colors.surfaceVariant,
    },
  };
}

/** Le thème sombre de l'application (celui qu'on prend quand l'utilisateur préfère le sombre) */
export const DARK_THEME_NAME = 'darkTheme';
/** Et le clair */
export const LIGHT_THEME_NAME = 'lightTheme';

// https://vuetifyjs.com/en/introduction/why-vuetify/#feature-guides
export default createVuetify({
  blueprint: md3,
  icons: {
    defaultSet: 'mdi',
    aliases: {
      ...aliases,
      substitutionAcceptedAccepter: substitution_accepted_accepter,
      substitutionAcceptedPoster: substitution_accepted_poster,
      substitutionPending: substitution_pending,
      switchAcceptedAccepter: switch_accepted_accepter,
      switchAcceptedPoster: switch_accepted_poster,
      switchPending: switch_pending,
      hybridAcceptedAsSubstitutionAccepter: hybrid_accepted_as_substitution_accepter,
      hybridAcceptedAsSubstitutionPoster: hybrid_accepted_as_substitution_poster,
      hybridAcceptedAsSwitchAccepter: hybrid_accepted_as_switch_accepter,
      hybridAcceptedAsSwitchPoster: hybrid_accepted_as_switch_poster,
      hybridPending: hybrid_pending,
    },
    sets: {
      mdi: mdiSvg,
    },
  },
  date: {
    locale: {
      fr: 'fr-FR',
    },
  },
  theme: {
    defaultTheme: DARK_THEME_NAME, // You can set the default theme (light or dark)
    themes: {
      darkTheme: withVuetifyColors(darkTheme),
      // TEMPORARY(christmas-theme)
      christmasTheme: withVuetifyColors(christmasTheme),
      christmasLightTheme: withVuetifyColors(christmasLightTheme),
      lightTheme: withVuetifyColors(lightTheme),
    },
  },
  components: {},
  locale: {
    locale: 'fr', // Set default locale to French
    messages: { fr }, // Provide French translations
  },
  defaults: {
    // global: {
    //   style: {
    //     fontFamily: 'Montserrat',
    //   },
    VBtnGroup: { size: 'default' },
    VBtn: { size: 'default' },
    VBtnToggle: { size: 'default' },
    // Interrupteurs Material 3 : piste arrondie, pouce qui grossit (un `inset` explicite sur l'interrupteur l'emporte), sans zone de message
    VSwitch: { inset: 'material', hideDetails: true },
    // Alertes teintées (26 sur 28 l'écrivaient) ; une alerte pleine l'écrit (`variant="elevated"`)
    VAlert: { variant: 'tonal' },
    // Cartes à grands coins ; un `rounded` explicite sur la carte l'emporte (menus et dialogues règlent le leur plus bas)
    VCard: { rounded: 'xl' },
    // },
    VDialog: {
      scrim: '#0F1416',
      class: 'pa-6',
      rounded: 'xl',

      VCardActions: {
        class: 'pa-0 ma-0',
        // Taille « small » par défaut ; un `size` explicite sur le bouton l'emporte.
        // Pas de `rounded` : le rayon et le rayon à l'appui viennent de la taille nommée (settings.scss)
        VBtn: {
          size: 'small',
          variant: 'flat',
        },
      },
    },
    // Menu MD3 : conteneur « surface container » (niveau 2, rayon 12 px : voir $menu-* dans settings.scss),
    // lignes de 48 px, libellé « label large ». Un prop explicite sur le menu ou la liste l'emporte.
    VMenu: {
      offset: 12,
      minWidth: 112,
      class: 'pa-0',
      VCard: {
        class: 'pa-2',
        color: 'primaryContainer',
        rounded: '16',
        VList: {
          rounded: '0',
          bgColor: 'transparent',
          density: 'default',
          class: 'pa-0',
          VListItem: {
            minHeight: 48,
            rounded: '12',
            color: 'onSecondaryContainer',

            VListItemTitle: {
              class: 'text-label-large',
            },
          },
          VListSubheader: {
            class: 'text-label-medium',
          },
        },
      },
    },
    VBottomSheet: {
      VDialog: {
        class: 'pa-0',
      },
    },
  },
});
