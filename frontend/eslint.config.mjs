// Fast lint tier for the frontend: plain browser JavaScript, no bundler, no
// TypeScript, no ES modules (scripts are loaded via <script> tags and share
// the global scope). Adapted from the vibe-coding-toolkit template -- the
// TypeScript tier, the import-x layering block and the data-access rule were
// all dropped because this project has none of the things they guard: no
// type checker, no import statements, no database client reachable from the
// browser.
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

import quality from "./eslint-rules/index.cjs";

export default defineConfig([
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        // Chart.js, loaded from a CDN <script> tag rather than installed as
        // a dependency -- no package.json entry will ever point at it.
        Chart: "readonly",
        // scripts/*.js are classic scripts, not modules: everything each one
        // declares at the top level lands on the shared global scope in
        // page load order. These are the cross-file functions other scripts
        // call -- all defined once, in scripts/utils.js.
        escapeHtml: "readonly",
        decodeJwtPayload: "readonly",
        getTipoUsuarioSeguro: "readonly",
        parseJsonSeguro: "readonly",
        getApiUrl: "readonly",
        showSuccessPopup: "readonly",
        showConfirmPopup: "readonly",
        showErrorPopup: "readonly",
        setupPasswordToggle: "readonly",
        showSnackbar: "readonly",
        // Defined once in scripts/perfil-comum.js, called from
        // perfil-musico.js and perfil-gestor.js.
        inicializarEstadosCidades: "readonly",
        inicializarExclusaoConta: "readonly",
        inicializarAlterarSenha: "readonly",
        carregarCidades: "readonly",
        // Defined once in scripts/banda-agenda.js, called from banda.js
        // (which also reads/writes dadosAgenda directly when a modal
        // saves or removes an event) and from banda-agenda-views.js.
        dadosAgenda: "writable",
        iniciarCalendario: "readonly",
        carregarAgenda: "readonly",
        renderCal: "readonly",
        renderMini: "readonly",
        renderProximosEventos: "readonly",
        onDragStart: "readonly",
        onDrop: "readonly",
        mostrarPopoverEvento: "readonly",
        abrirModalNovaData: "readonly",
        isoToday: "readonly",
        isoDate: "readonly",
        eventosDosDia: "readonly",
        CAL: "readonly",
        MESES: "readonly",
        DIAS_SEMANA: "readonly",
        HORAS: "readonly",
        COR_TIPO: "readonly",
        // Defined once in scripts/banda-agenda-views.js, called from
        // scripts/banda-agenda.js.
        renderMes: "readonly",
        criarCelulaMes: "readonly",
        getSemana: "readonly",
        renderSemana: "readonly",
        renderDia: "readonly",
      },
    },
  },
  js.configs.recommended,

  {
    // The one file in this project that runs under Node instead of in the
    // browser: a build-time script that writes scripts/config.js from an
    // environment variable.
    files: ["generate-config.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { ...globals.node },
    },
  },

  {
    files: ["**/*.js"],
    plugins: { quality },
    rules: {
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-var": "error",
      // Baseline 9 as of 2026-09-05. Zero violations promotes this to "error".
      "prefer-const": "warn",
      // Baseline 21 as of 2026-09-05. Zero violations promotes this to "error".
      "no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Baseline 2 as of 2026-09-05: both are the same real bug
      // (carregarSubtabIntegrantes, called in scripts/banda.js, is never
      // defined anywhere). Not fixed here -- installing the gate and
      // measuring what it catches is this step's whole job.
      "no-undef": "warn",
      // The size and complexity budget is all "warn" on purpose. These
      // numbers are a conversation starter about factoring, not a gate --
      // promote one to "error" once the count for it reaches zero.
      complexity: ["warn", 12],
      "max-depth": ["warn", 4],
      "max-statements": ["warn", 20],
      "max-params": ["warn", 4],
      "max-lines-per-function": [
        "warn",
        { max: 150, skipBlankLines: true, skipComments: true },
      ],
      "max-nested-callbacks": ["warn", 3],
      // Started at 4 offenders (08-eslint-quality-gates-install.md); the
      // gate stays "error" and whatever hasn't been split yet is named
      // explicitly here instead of the rule being softened. Two came down
      // (perfil-gestor.js, and banda-agenda.js/-views.js born under budget)
      // via 09-file-size-refactor.md batch 1 -- see the split history for
      // banda.js and perfil-musico.js, still over budget and still listed.
      "quality/max-lines": [
        "error",
        {
          ignore: [
            "scripts/banda.js",
            "scripts/perfil-musico.js",
            "scripts/financeiro-dashboard.js",
          ],
        },
      ],
      // Baseline 65 as of 2026-09-05. Zero violations promotes this to "error".
      "quality/no-direct-console": [
        "warn",
        { logger: "the project logging helper" },
      ],
    },
  },
  {
    // The same file budget for test files, at "warn", should this project
    // add automated tests later. Placed after the "error" block above: for a
    // file matched by both, flat config applies the later block last, so an
    // override placed earlier would be silently replaced instead.
    files: ["**/*.test.js", "**/{__tests__,__mocks__,fixtures,mocks}/**/*.js"],
    plugins: { quality },
    rules: {
      "quality/max-lines": ["warn", { includeTests: true }],
    },
  },
  {
    files: ["**/*.test.js"],
    rules: {
      "max-statements": "off",
      "max-lines-per-function": "off",
      "max-nested-callbacks": "off",
    },
  },
  {
    files: ["eslint-rules/**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { module: "readonly", require: "readonly" },
    },
  },
  globalIgnores(["node_modules/**", "package-lock.json"]),
]);
