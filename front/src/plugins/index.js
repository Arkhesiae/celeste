/**
 * plugins/index.js
 *
 * Automatically included in `./src/main.js`
 */

// Plugins
import vuetify from './vuetify';
import pinia from '@/stores';
import router from '@/router';
import { PiniaColada } from '@pinia/colada';
import { scrollRestorationOptions } from '@/router/scrollRestoration.js';
import { ScrollRestoration } from 'vue-router/experimental';
import errorHandler from './errorHandler.js';

export function registerPlugins(app) {
  // Le plugin de défilement s'installe avant le routeur, Pinia Colada après Pinia
  app
    .use(vuetify)
    .use(ScrollRestoration, scrollRestorationOptions(router))
    .use(router)
    .use(pinia)
    .use(PiniaColada)
    .use(errorHandler);
}
