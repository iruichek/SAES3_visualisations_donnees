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

function correspondAuxFiltres(ligne, { ville, debut, fin }) {
  return (!ville || ligne.ville === ville) &&
    (!debut || ligne.date.slice(0, debut.length) >= debut) &&
    (!fin || ligne.date.slice(0, fin.length) <= fin)
}

export async function getVilles(session) {
  if (utiliserApi) {
    const { villes } = await appelerApi('/villes', session)
    return villes.map(({ nom }) => nom)
  }

  const donnees = await lireDonneesLocales()
  const villes = new Set(Object.values(donnees).flatMap((lignes) => lignes.map(({ ville }) => ville)))
  return [...villes].sort((a, b) => a.localeCompare(b, 'fr'))
}

export async function getReferentiels(session) {
  if (utiliserApi) {
    const [{ sources }, villes] = await Promise.all([
      appelerApi('/sources', session),
      getVilles(session),
    ])
    return { sources, villes }
  }

  const donnees = await lireDonneesLocales()
  const sources = Object.entries(donnees).map(([id, lignes]) => ({
    id,
    champs: Object.keys(lignes[0]).filter((champ) => !champsContexte.has(champ)),
    periode: {
      debut: lignes[0].date.slice(0, 7),
      fin: lignes.at(-1).date.slice(0, 7),
    },
  }))

  return { sources, villes: await getVilles(session) }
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
    .filter((ligne) => correspondAuxFiltres(ligne, { ville, debut, fin }))
    .map((ligne) => ({
      ville: ligne.ville,
      date: ligne.date,
      valeur: ligne[champ],
      contexte: ligne.contexte,
    }))
}

export async function getEvolution({ ville, variableMeteo, debut, fin }, session) {
  if (utiliserApi) {
    const { serie } = await appelerApi(`/villes/${encodeURIComponent(ville)}/evolution`, session, {
      variable_meteo: variableMeteo,
      debut,
      fin,
    })
    return serie
  }

  const donnees = await lireDonneesLocales()
  const meteoParDate = new Map(
    donnees.meteo_mensuelle
      .filter((ligne) => ligne.ville === ville)
      .map((ligne) => [ligne.date, ligne[variableMeteo]]),
  )

  const trainsParDate = new Map()
  for (const ligne of donnees.tgv) {
    if (!correspondAuxFiltres(ligne, { ville, debut, fin })) continue

    const totaux = trainsParDate.get(ligne.date) ?? {
      nb_train_prevu: 0,
      nb_train_retard_arrivee: null,
      nb_annulation: 0,
    }
    totaux.nb_train_prevu += ligne.nb_train_prevu
    totaux.nb_annulation += ligne.nb_annulation
    if (Number.isFinite(ligne.nb_train_retard_arrivee)) {
      totaux.nb_train_retard_arrivee = (totaux.nb_train_retard_arrivee ?? 0) +
        ligne.nb_train_retard_arrivee
    }
    trainsParDate.set(ligne.date, totaux)
  }

  const serie = []
  for (const [date, totaux] of trainsParDate) {
    const meteo = meteoParDate.get(date)
    if (!Number.isFinite(meteo) || !totaux.nb_train_prevu || totaux.nb_train_retard_arrivee === null) {
      continue
    }

    serie.push({
      mois: date.slice(0, 7),
      taux_retard: totaux.nb_train_retard_arrivee / totaux.nb_train_prevu,
      ...totaux,
      meteo: { variable: variableMeteo, valeur: meteo },
    })
  }
  return serie
}
