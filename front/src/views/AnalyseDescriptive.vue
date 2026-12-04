<template>
  <main class="analyse">
    <header class="bandeau-analyse">
      <div class="contenu-analyse">
        <h1>Analyse descriptive</h1>
      </div>
    </header>

    <div class="contenu-analyse panneaux">
      <section class="panneau" aria-labelledby="titre-filtres">
        <h2 id="titre-filtres">Filtres</h2>
        <p v-if="chargement" role="status">Chargement des sources…</p>

        <form v-if="sources.length" class="filtres" @submit.prevent="analyser">
          <label>
            Source
            <select :value="filtres.source" @change="choisirSource($event.target.value)">
              <option v-for="source in sources" :key="source.id" :value="source.id">
                {{ nomSource(source.id) }}
              </option>
            </select>
          </label>

          <label>
            Indicateur
            <select v-model="filtres.champ" required>
              <option v-for="champ in sourceActive?.champs" :key="champ" :value="champ">
                {{ nomChamp(champ) }}
              </option>
            </select>
          </label>

          <label>
            Ville
            <select v-model="filtres.ville">
              <option value="">Toutes les villes</option>
              <option v-for="ville in villes" :key="ville" :value="ville">{{ ville }}</option>
            </select>
          </label>

          <label>
            Date de début
            <input v-model="filtres.debut" type="date" />
          </label>

          <label>
            Date de fin
            <input v-model="filtres.fin" type="date" />
          </label>

          <button type="submit" :disabled="analyseEnCours || !filtres.champ">Analyser</button>
        </form>

        <p v-if="sourceActive?.periode" class="texte-secondaire">
          Données disponibles de {{ afficherMois(sourceActive.periode.debut) }}
          à {{ afficherMois(sourceActive.periode.fin) }}.
        </p>
        <p v-if="analyseEnCours" role="status">Calcul de l’analyse…</p>
        <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>
        <button v-if="erreur && !sources.length && !chargement" type="button" @click="initialiser">
          Réessayer
        </button>
      </section>

      <template v-if="resultat">
        <section class="panneau" aria-labelledby="titre-resultats">
          <h2 id="titre-resultats">{{ nomChamp(resultat.champ) }}</h2>

          <dl class="statistiques">
            <div v-for="mesure in mesures" :key="mesure.libelle">
              <dt>{{ mesure.libelle }}</dt>
              <dd>
                {{ mesure.valeur }}
                <span v-if="resultat.champ === 'taux_retard'" class="mesure-description">
                  {{ mesure.description }}
                </span>
              </dd>
            </div>
          </dl>

          <p v-if="!resultat.statistiques.effectif" role="status">
            Aucune valeur numérique pour cette sélection.
          </p>
        </section>

        <section v-if="resultat.classes.length" class="panneau" aria-labelledby="titre-histogramme">
          <h2 id="titre-histogramme">Histogramme</h2>
          <p class="texte-secondaire">Nombre d’observations par intervalle</p>

          <div class="defilement">
            <ol class="histogramme" :style="{ '--classes': resultat.classes.length }">
              <li v-for="(classe, index) in resultat.classes" :key="index">
                <div class="zone-barre">
                  <div class="barre" :style="{ height: `${classe.effectif / effectifMax * 100}%` }">
                    <span>{{ classe.effectif }}</span>
                  </div>
                </div>
                <span class="intervalle">{{ libelleClasse(classe, index) }}</span>
              </li>
            </ol>
          </div>
        </section>

        <details v-if="resultat.enregistrements.length" class="panneau">
          <summary>Observations ({{ nombre.format(resultat.enregistrements.length) }})</summary>
          <div class="defilement">
            <table>
              <thead>
                <tr>
                  <th scope="col">Mois</th>
                  <th scope="col">{{ resultat.source === 'tgv' ? 'Ville de départ' : 'Ville' }}</th>
                  <th scope="col">Valeur</th>
                  <th v-if="resultat.source === 'tgv'" scope="col">Liaison</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ligne in lignesAffichees" :key="`${ligne.date}-${ligne.ville}-${ligne.contexte}`">
                  <td>{{ afficherMois(ligne.date) }}</td>
                  <td>{{ ligne.ville }}</td>
                  <td>{{ afficherValeur(ligne.valeur, resultat.champ) }}</td>
                  <td v-if="resultat.source === 'tgv'">{{ ligne.contexte }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="nombrePages > 1" class="pagination">
            <button type="button" :disabled="page === 1" @click="page--">Précédent</button>
            <span>Page {{ page }} sur {{ nombrePages }}</span>
            <button type="button" :disabled="page === nombrePages" @click="page++">Suivant</button>
          </div>
        </details>
      </template>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { getEnregistrements, getReferentiels } from '@/services/analyseDescriptiveService.js'
import { analyserEnregistrements } from '@/services/statistiquesDescriptives.js'
import { useAuthStore } from '@/stores/auth.js'

const nomsSources = { tgv: 'TGV', meteo_mensuelle: 'Météo mensuelle' }
const nomsChamps = {
  duree_moyenne: 'Durée moyenne du trajet (min)',
  nb_train_prevu: 'Trains prévus',
  nb_annulation: 'Trains annulés',
  nb_train_depart_retard: 'Trains en retard au départ',
  retard_moyen_depart: 'Retard moyen au départ (min)',
  retard_moyen_tous_trains_depart: 'Retard moyen au départ, tous trains (min)',
  nb_train_retard_arrivee: 'Trains en retard à l’arrivée',
  retard_moyen_arrivee: 'Retard moyen à l’arrivée (min)',
  retard_moyen_tous_trains_arrivee: 'Retard moyen à l’arrivée, tous trains (min)',
  nb_train_retard_sup_15: 'Trains en retard de plus de 15 min',
  nb_train_retard_sup_60: 'Trains en retard de plus de 60 min',
  prct_cause_externe: 'Part des causes externes',
  prct_cause_infra: 'Part des causes liées à l’infrastructure',
  prct_cause_gestion_trafic: 'Part des causes liées à la gestion du trafic',
  prct_cause_materiel_roulant: 'Part des causes liées au matériel roulant',
  prct_cause_gestion_gare: 'Part des causes liées à la gestion des gares',
  prct_cause_prise_en_charge_voyageurs: 'Part des causes liées à la prise en charge des voyageurs',
  taux_retard: 'Taux de retard',
  precip_cumul_mm: 'Cumul des précipitations (mm)',
  pluie_cumul_mm: 'Cumul de pluie (mm)',
  temp_moy_c: 'Température moyenne (°C)',
  rafale_max_kmh: 'Rafale maximale (km/h)',
  nb_jours_gel: 'Jours de gel',
  nb_jours_canicule: 'Jours de canicule',
  nb_jours_forte_pluie: 'Jours de forte pluie',
  nb_jours_vent_fort: 'Jours de vent fort',
  nb_jours_neige: 'Jours de neige',
  nb_jours_neige_marquee: 'Jours de neige marquée',
}

const auth = useAuthStore()
const sources = ref([])
const villes = ref([])
const filtres = reactive({ source: '', champ: '', ville: '', debut: '', fin: '' })
const resultat = ref(null)
const chargement = ref(true)
const analyseEnCours = ref(false)
const erreur = ref('')
const page = ref(1)
const lignesParPage = 12

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 })
const pourcentage = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 2 })
const mois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const sourceActive = computed(() => sources.value.find(({ id }) => id === filtres.source))
const nombrePages = computed(() => Math.ceil(resultat.value.enregistrements.length / lignesParPage))
const lignesAffichees = computed(() => {
  const debut = (page.value - 1) * lignesParPage
  return resultat.value.enregistrements.slice(debut, debut + lignesParPage)
})
const effectifMax = computed(() => Math.max(...resultat.value.classes.map(({ effectif }) => effectif)))
const mesures = computed(() => {
  const { champ, statistiques } = resultat.value
  const { effectif, moyenne, mediane, mode, ecart_type, min, max } = statistiques
  return [
    {
      libelle: 'Effectif',
      valeur: nombre.format(effectif),
      description: 'Une mesure par liaison TGV et par mois.',
    },
    {
      libelle: 'Moyenne',
      valeur: afficherValeur(moyenne, champ),
      description: 'Somme des taux divisée par le nombre de mesures.',
    },
    {
      libelle: 'Médiane',
      valeur: afficherValeur(mediane, champ),
      description: 'Valeur centrale des taux classés du plus faible au plus élevé.',
    },
    {
      libelle: 'Mode',
      valeur: mode?.map((valeur) => afficherValeur(valeur, champ)).join(', ') ?? '—',
      description: mode ? 'Taux qui reviennent le plus souvent.' : 'Aucun taux ne se répète.',
    },
    {
      libelle: 'Écart-type',
      valeur: afficherValeur(ecart_type, champ, true),
      description: ecart_type === null
        ? 'Au moins deux taux sont nécessaires.'
        : 'Dispersion des taux autour de la moyenne.',
    },
    {
      libelle: 'Minimum',
      valeur: afficherValeur(min, champ),
      description: 'Taux de retard le plus faible.',
    },
    {
      libelle: 'Maximum',
      valeur: afficherValeur(max, champ),
      description: 'Taux de retard le plus élevé.',
    },
  ]
})

function nomSource(source) {
  return nomsSources[source] ?? source
}

function nomChamp(champ) {
  return nomsChamps[champ] ?? champ
}

function afficherMois(date) {
  return mois.format(new Date(`${date.slice(0, 7)}-01T00:00:00Z`))
}

function afficherValeur(valeur, champ, ecartType = false) {
  if (!Number.isFinite(valeur)) return '—'
  if (champ === 'taux_retard' || champ.startsWith('prct_')) {
    const ratio = champ === 'taux_retard' ? valeur : valeur / 100
    return ecartType ? `${nombre.format(ratio * 100)} pts` : pourcentage.format(ratio)
  }
  return nombre.format(valeur)
}

function libelleClasse({ debut, fin }, index) {
  const { champ, classes } = resultat.value
  const borneDebut = afficherValeur(debut, champ)
  if (debut === fin) return borneDebut

  const fermeture = index === classes.length - 1 ? ']' : '['
  return `[${borneDebut} ; ${afficherValeur(fin, champ)}${fermeture}`
}

function choisirSource(id) {
  filtres.source = id
  const champs = sourceActive.value?.champs ?? []
  filtres.champ = champs.includes('taux_retard') ? 'taux_retard' : champs[0] ?? ''
}

async function initialiser() {
  chargement.value = true
  erreur.value = ''

  try {
    const referentiels = await getReferentiels(auth.session.sessionId)
    sources.value = referentiels.sources
    villes.value = referentiels.villes
    if (sources.value.length) choisirSource(sources.value[0].id)
  } catch (cause) {
    erreur.value = cause.message
  } finally {
    chargement.value = false
  }

  if (filtres.champ) await analyser()
}

async function analyser() {
  erreur.value = ''
  const selection = { ...filtres }
  if (selection.debut && selection.fin && selection.debut > selection.fin) {
    erreur.value = 'La date de début doit précéder ou être égale à la date de fin.'
    return
  }

  analyseEnCours.value = true
  resultat.value = null
  page.value = 1

  try {
    const enregistrements = await getEnregistrements(selection, auth.session.sessionId)
    resultat.value = {
      source: selection.source,
      champ: selection.champ,
      enregistrements,
      ...analyserEnregistrements(enregistrements),
    }
  } catch (cause) {
    erreur.value = cause.message
  } finally {
    analyseEnCours.value = false
  }
}

onMounted(initialiser)
</script>

<style scoped>
.analyse {
  background: #f1f5f9;
  color: #1e293b;
  font-family: system-ui, sans-serif;
}

.contenu-analyse {
  max-width: 1100px;
  margin-inline: auto;
  padding-inline: clamp(1rem, 3vw, 2rem);
}

.bandeau-analyse {
  padding-block: 2.5rem;
}

h1 {
  margin: 0;
  font-size: clamp(2rem, 4vw, 3rem);
  letter-spacing: -0.035em;
}

h2 { margin: 0 0 1rem; font-size: 1.3rem; }

.panneaux { display: grid; gap: 1.25rem; padding-block: 1.5rem 3rem; }

.panneau {
  min-width: 0;
  padding: clamp(1rem, 3vw, 1.75rem);
  border: 1px solid #dbe4ee;
  border-radius: 0.75rem;
  background: white;
}

.filtres {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  align-items: end;
  gap: 1rem;
}

.filtres label { display: grid; gap: 0.35rem; min-width: 0; font-weight: 600; }

.filtres input,
.filtres select {
  box-sizing: border-box;
  width: 100%;
  min-height: 2.6rem;
  min-width: 0;
  padding: 0.5rem;
  border: 1px solid #94a3b8;
  border-radius: 0.4rem;
  background: white;
  color: inherit;
  font: inherit;
  font-weight: 400;
}

button {
  min-height: 2.6rem;
  padding: 0.5rem 1rem;
  border: 0;
  border-radius: 0.4rem;
  background: #1e293b;
  color: white;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button:hover:enabled { background: #334155; }
button:disabled { opacity: 0.55; cursor: default; }
.texte-secondaire { color: #475569; font-size: 0.9rem; }
.erreur { color: #991b1b; }
.panneau > :last-child { margin-bottom: 0; }

.statistiques {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  gap: 0.75rem;
  margin: 1rem 0 0;
}

.statistiques > div { padding: 0.8rem; border-radius: 0.4rem; background: #e6f3ff; }
dt { font-size: 0.85rem; }
dd { margin: 0.25rem 0 0; font-size: 1.2rem; font-weight: 700; overflow-wrap: anywhere; }

.mesure-description {
  display: block;
  margin-top: 0.4rem;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 400;
}

.defilement { overflow-x: auto; }

.histogramme {
  display: grid;
  grid-template-columns: repeat(var(--classes), minmax(0, 1fr));
  min-width: calc(var(--classes) * 5rem);
  margin: 0;
  padding: 1.5rem 0 0;
  list-style: none;
}

.histogramme li { text-align: center; }

.zone-barre {
  position: relative;
  height: 11rem;
  border-bottom: 1px solid #94a3b8;
  background: repeating-linear-gradient(to top, #e2e8f0 0 1px, transparent 1px 25%);
}

.barre { position: absolute; inset: auto 1px 0; background: #0369a1; }
.barre span { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); font-size: 0.8rem; }
.intervalle { display: block; padding: 0.5rem 0.2rem 0; font-size: 0.75rem; }

summary { font-weight: 700; cursor: pointer; }
table { width: 100%; margin-top: 1rem; border-collapse: collapse; }
th, td { padding: 0.7rem; border-bottom: 1px solid #e2e8f0; text-align: left; }
th { background: #f1f5f9; }
td { vertical-align: top; }
.pagination { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-top: 1rem; }
</style>
