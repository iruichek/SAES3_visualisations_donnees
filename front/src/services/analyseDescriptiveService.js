import urlDonnees from '@/data/analyse-descriptive.json?url'

const utiliserApi = import.meta.env.VITE_ANALYSE_MODE === 'api'
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const champsContexte = new Set(['ville', 'date', 'contexte'])
let donneesLocales

async function lireDonneesLocales() {
  if (!donneesLocales) {
    const reponse = await fetch(urlDonnees)
    if (!reponse.ok) throw new Error('Impossible de charger les données locales.')
    donneesLocales = await reponse.json()
  }

  return donneesLocales
}

async function appelerApi(chemin, session, filtres = {}) {
  const params = new URLSearchParams({ session })
  for (const [cle, valeur] of Object.entries(filtres)) {
    if (valeur) params.set(cle, valeur)
  }

  const reponse = await fetch(`${apiBaseUrl}/api${chemin}?${params}`)
  const corps = await reponse.json().catch(() => null)
  if (!reponse.ok || !corps) {
    throw new Error(corps?.erreur?.message ?? `L’API est indisponible (${reponse.status}).`)
  }

  return corps
}

export async function getReferentiels(session) {
  if (utiliserApi) {
    const [{ sources }, { villes }] = await Promise.all([
      appelerApi('/sources', session),
      appelerApi('/villes', session),
    ])
    return { sources, villes: villes.map(({ nom }) => nom) }
  }

  const donnees = await lireDonneesLocales()
  const villes = new Set()
  const sources = Object.entries(donnees).map(([id, lignes]) => {
    for (const ligne of lignes) villes.add(ligne.ville)

    return {
      id,
      champs: Object.keys(lignes[0]).filter((champ) => !champsContexte.has(champ)),
      periode: {
        debut: lignes[0].date.slice(0, 7),
        fin: lignes.at(-1).date.slice(0, 7),
      },
    }
  })

  return { sources, villes: [...villes].sort((a, b) => a.localeCompare(b, 'fr')) }
}

export async function getEnregistrements({ source, champ, ville, debut, fin }, session) {
  if (utiliserApi) {
    const chemin = `/sources/${encodeURIComponent(source)}/enregistrements`
    const filtres = { champ, ville, debut, fin, limite: 20_000 }
    const premierePage = await appelerApi(chemin, session, { ...filtres, page: 1 })
    const enregistrements = [...premierePage.enregistrements]

    for (let page = 2; page <= premierePage.pages; page++) {
      const suite = await appelerApi(chemin, session, { ...filtres, page })
      enregistrements.push(...suite.enregistrements)
    }

    return enregistrements
  }

  const donnees = await lireDonneesLocales()
  return donnees[source]
    .filter((ligne) =>
      (!ville || ligne.ville === ville) &&
      (!debut || ligne.date.slice(0, debut.length) >= debut) &&
      (!fin || ligne.date.slice(0, fin.length) <= fin),
    )
    .map((ligne) => ({
      ville: ligne.ville,
      date: ligne.date,
      valeur: ligne[champ],
      contexte: ligne.contexte,
    }))
}
