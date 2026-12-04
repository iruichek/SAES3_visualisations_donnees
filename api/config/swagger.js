const fs = require('node:fs');
const path = require('node:path');

const yaml = require('js-yaml');

// Spécification OpenAPI du lot 4 (routes d'analyse).
const specPath = path.join(__dirname, '..', 'openapi', 'swagger-analyses.yaml');
const spec = yaml.load(fs.readFileSync(specPath, 'utf8'));

module.exports = { spec, specPath };
