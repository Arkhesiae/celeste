import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import {transformAssetUrls} from 'vite-plugin-vuetify'
import VueRouter from 'vue-router/vite'
import Layouts from 'vite-plugin-vue-layouts-next'
import Vue from "@vitejs/plugin-vue";
import Vuetify from "vite-plugin-vuetify";
import svgLoader from 'vite-svg-loader'
import Components from "unplugin-vue-components/vite";
import AutoImport from "unplugin-auto-import/vite";
import mdiIcons from './vite-plugins/mdiIcons.js'

// Les polices de la première peinture (texte courant, titres) sont annoncées dans le HTML : sans cela le navigateur ne les découvre
// qu'après avoir lu et analysé la feuille de style, et le texte attend. Seules celles-ci, en woff2.
const FIRST_PAINT_FONTS = [/roboto-latin-400-normal-.*.woff2$/, /google-sans-latin-400-normal-.*.woff2$/, /google-sans-latin-500-normal-.*.woff2$/];
const preloadFonts = () => ({
  name: 'preload-first-paint-fonts',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return;
      const tags = Object.keys(bundle)
        .filter((file) => FIRST_PAINT_FONTS.some((pattern) => pattern.test(file)))
        .map((file) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: '/' + file },
          injectTo: 'head-prepend',
        }));
      return tags;
    },
  },
});

export default defineConfig({
  base: '/',
  plugins: [
    VueRouter(),
    Layouts({
      // Les layouts se choisissent par dossier de pages (router/index.js) ; sans règle, la page est une page connectée
      defaultLayout: 'user',
      inheritDefaultLayout: false
    }),
    Vue({
      template: { transformAssetUrls }
    }),
    Vuetify({
      autoImport: true,
      styles: {
        configFile: 'src/styles/settings.scss',
      },
    }),
    Components(),
    svgLoader(),
    mdiIcons(),
    preloadFonts(),
    AutoImport({
      imports: [
        'vue',
        'vue-router',
      ],
      eslintrc: {
        enabled: true,
        filepath: './.eslintrc-auto-import.json',
        globalsPropValue: true,
      },
      vueTemplate: true,
    }),
  ],
  define: { 'process.env': {} },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
    extensions: [
      '.js',
      '.json',
      '.jsx',
      '.mjs',
      '.ts',
      '.tsx',
      '.vue',
    ],
  },
  server: {
    port: 30035,
  },
  css: {
    preprocessorOptions: {
      sass: {
        api: 'modern-compiler',
      },
    },
  },
})
