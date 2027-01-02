const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const dossierOpenApi = path.join(__dirname, '..', 'openapi');
const fichiers = [
  'swagger-auth.yaml',
  'swagger-admin.yaml',
  'swagger-accueil.yaml',
  'swagger-analyses.yaml',
];

function fusionnerSpecs(listeFichiers) {
  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'API SAE S3 Groupe 7 — TGV & Météo',
      version: '1.0.0',
      description: [
        'API REST du projet NuageSurLesRails (données TGV SNCF Open Data et météo Open-Meteo).',
        '',
        '- **Routes publiques** (sans cadenas) : `POST /auth/login`, `POST /auth/register`, `GET /accueil`, et images `/graphiques/*`.',
        '- **Routes protégées** : passer le paramètre `session` (bouton **Authorize**).',
        '- **Limite S3** : `verifierSession` vérifie uniquement la présence de `session` ; le contrôle strict du rôle `admin` et des jetons signés est prévu au S4.',
        '- Format d’erreur commun : `{ "erreur": { "code": "...", "message": "..." } }`.',
      ].join('\n'),
    },
    servers: [{ url: 'http://localhost:3000/api' }],
    tags: [],
    security: [{ session: [] }],
    paths: {},
    components: {
      securitySchemes: {},
      parameters: {},
      schemas: {},
      responses: {},
    },
  };

  for (const fichier of listeFichiers) {
    const contenu = yaml.load(fs.readFileSync(path.join(dossierOpenApi, fichier), 'utf8'));
    if (contenu.tags) spec.tags.push(...contenu.tags);
    if (contenu.paths) Object.assign(spec.paths, contenu.paths);
    if (contenu.components?.securitySchemes) {
      Object.assign(spec.components.securitySchemes, contenu.components.securitySchemes);
    }
    if (contenu.components?.parameters) {
      Object.assign(spec.components.parameters, contenu.components.parameters);
    }
    if (contenu.components?.schemas) {
      Object.assign(spec.components.schemas, contenu.components.schemas);
    }
    if (contenu.components?.responses) {
      Object.assign(spec.components.responses, contenu.components.responses);
    }
  }

  return spec;
}

const specPath = path.join(dossierOpenApi, 'swagger-analyses.yaml');
const spec = fusionnerSpecs(fichiers);

module.exports = { spec, specPath };
