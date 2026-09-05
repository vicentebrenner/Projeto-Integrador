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
    // Scoped to **/*.js: this project's own eslint.config.mjs is also
    // linted by default, and it needs sourceType "module" for its
    // import/export -- forcing "script" globally broke that.
    files: ["**/*.js"],
    languageOptions: {
      // Flat config defaults sourceType to "module". These are classic
      // <script> tags with no import/export -- "script" is what they
      // actually are, and it's also what makes ESLint's own /* exported */
      // directive comments take effect (they're a no-op under "module").
      sourceType: "script",
      globals: {
        ...globals.browser,
        // Chart.js, loaded from a CDN <script> tag rather than installed as
        // a dependency -- no package.json entry will ever point at it.
        Chart: "readonly",
      },
    },
  },
  js.configs.recommended,

  // scripts/*.js are classic scripts, not modules: everything a file
  // declares at the top level lands on the shared global scope in page
  // load order, and sibling scripts call it as a plain global. Each block
  // below declares one shared file's public surface as a global for every
  // OTHER file -- `ignores` excludes the file that actually declares them,
  // so it doesn't collide with its own declaration (no-redeclare) now that
  // sourceType is "script". The defining file itself is already covered by
  // its own /* exported */ comment, which is what silences no-unused-vars
  // there.
  {
    files: ["**/*.js"],
    ignores: ["scripts/utils.js"],
    languageOptions: {
      globals: {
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
      },
    },
  },
  {
    // Called from perfil-musico.js and perfil-gestor.js.
    files: ["**/*.js"],
    ignores: ["scripts/perfil-comum.js"],
    languageOptions: {
      globals: {
        inicializarEstadosCidades: "readonly",
        inicializarExclusaoConta: "readonly",
        inicializarAlterarSenha: "readonly",
        carregarCidades: "readonly",
      },
    },
  },
  {
    // Called from banda.js (which also reads/writes dadosAgenda directly
    // when a modal saves or removes an event) and from
    // banda-agenda-views.js.
    files: ["**/*.js"],
    ignores: ["scripts/banda-agenda.js"],
    languageOptions: {
      globals: {
        dadosAgenda: "writable",
        iniciarCalendario: "readonly",
        carregarAgenda: "readonly",
        renderCal: "readonly",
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
      },
    },
  },
  {
    // Called from scripts/banda-agenda.js.
    files: ["**/*.js"],
    ignores: ["scripts/banda-agenda-views.js"],
    languageOptions: {
      globals: {
        renderMes: "readonly",
        getSemana: "readonly",
        renderSemana: "readonly",
        renderDia: "readonly",
        renderMini: "readonly",
      },
    },
  },
  {
    // The logging adapter, defined once in scripts/logger.js.
    files: ["**/*.js"],
    ignores: ["scripts/logger.js"],
    languageOptions: {
      globals: { logger: "readonly" },
    },
  },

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
      // Baseline 9 as of 2026-09-05, fixed (all mechanical let->const) via
      // 02-eslint-warning-burndown.md. Back to "error".
      "prefer-const": "error",
      // Baseline 21 as of 2026-09-05, fixed via 02-eslint-warning-burndown.md:
      // ~14 genuine unused vars/args, and ~25 cross-file false positives
      // (functions/vars only called from a sibling script, not this one --
      // /* exported */ comments in the four shared-module files tell this
      // rule about them; see utils.js, perfil-comum.js, banda-agenda.js,
      // banda-agenda-views.js). Back to "error".
      "no-unused-vars": [
        "error",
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
      //
      // 02-eslint-warning-burndown.md decision gate: 67 warnings here as of
      // 2026-09-05, concentrated in a handful of already-huge functions
      // (banda.js's and perfil-musico.js's whole top-level DOMContentLoaded
      // closures, carregarPerfil at complexity 41, carregarFinanceiro at 76
      // statements, and similar). Chosen: fix the cheap majority, track the
      // expensive tail as debt (option B). Fixed via small, isolated
      // extractions verified in-browser: global.js's menu-dropdown builder,
      // banda.js's renderRepertorioLista/abrirModalTransacao. 64 remain,
      // all inside functions large enough that splitting them safely is the
      // same kind of work as 09-file-size-refactor.md, not a lint fix --
      // left for that process instead of rushed through here without a
      // test suite to catch a mistake.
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
      // Baseline 65 as of 2026-09-05, fixed via 02-eslint-warning-burndown.md:
      // scripts/logger.js is a thin passthrough (still calls console.* under
      // the hood -- no behavior change), and all call sites route through
      // it now. Back to "error".
      "quality/no-direct-console": [
        "error",
        { logger: "the project logging helper" },
      ],
    },
  },
  {
    // The log adapter itself, plus the one script that runs under Node at
    // build time rather than in the browser -- printing its result to the
    // terminal is the normal way a CLI build step communicates, not
    // something with a browser page to route through an adapter. Must come
    // after the block above that turns quality/no-direct-console on: for a
    // file matched by both, flat config applies the later block's rules
    // last, so an "off" placed earlier would be silently overridden by the
    // "warn"/"error" that follows it.
    files: ["scripts/logger.js", "generate-config.js"],
    plugins: { quality },
    rules: {
      "quality/no-direct-console": "off",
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
