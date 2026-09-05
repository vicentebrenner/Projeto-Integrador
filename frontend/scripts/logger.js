// Thin logging adapter. Every method here just forwards to the matching
// console method -- nothing about logging behaves differently today.
// This exists so quality/no-direct-console has one approved place to
// route through; filtering by environment or sending logs somewhere else
// later is a change to make here, once, instead of at every call site.
// (quality/no-direct-console is turned off for this one file in
// eslint.config.mjs -- it IS the adapter the rule points everyone else to.)
/* exported logger */
const logger = {
    log: (...args) => console.log(...args),
    warn: (...args) => console.warn(...args),
    error: (...args) => console.error(...args),
};
