<template>
  <main class="analyse">
    <header class="bandeau-analyse">
      <div class="contenu-analyse">
        <h1>Évolution des retards et de la météo</h1>
      </div>
    </header>

    <div class="contenu-analyse panneaux">
      <section class="panneau" aria-labelledby="titre-filtres">
        <h2 id="titre-filtres">Filtres</h2>
        <p v-if="chargement" role="status">Chargement des villes…</p>

        <form v-if="villes.length" class="filtres" @submit.prevent="generer">
          <label>
            Ville de départ
            <select v-model="filtres.ville" required>
              <option v-for="ville in villes" :key="ville" :value="ville">{{ ville }}</option>
            </select>
          </label>

          <label>
            Variable météo
            <select v-model="filtres.variableMeteo" required>
              <option v-for="(libelle, variable) in variablesMeteo" :key="variable" :value="variable">
                {{ libelle }}
              </option>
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

          <button type="submit" :disabled="generationEnCours">Générer le graphique</button>
        </form>

        <p v-if="generationEnCours" role="status">Chargement des observations…</p>
        <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>
        <button v-if="erreur && !villes.length && !chargement" type="button" @click="chargerVilles">
          Réessayer
        </button>
      </section>

      <section v-if="resultat" class="panneau" aria-labelledby="titre-graphique">
        <h2 id="titre-graphique">Évolution mensuelle à {{ resultat.ville }}</h2>
        <p v-if="!resultat.serie.length" role="status">
          Aucune observation TGV et météo pour ces filtres.
        </p>
        <template v-else>
          <div class="graphique">
            <canvas
              ref="canvas"
              role="img"
              :aria-label="`Taux de retard des TGV et ${variablesMeteo[resultat.variableMeteo]} à ${resultat.ville}, par mois`"
            ></canvas>
          </div>
          <p v-if="moisManquants" class="texte-secondaire">
            Les pointillés relient les observations séparées par un ou plusieurs mois sans données.
          </p>
        </template>
      </section>
    </div>
  </main>
</template>

<script setup>
import { Chart, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { getEvolution, getVilles } from '@/services/analyseDescriptiveService.js'
import { useAuthStore } from '@/stores/auth.js'

Chart.register(LineController, LineElement, PointElement, LinearScale, Legend, Tooltip)

const variablesMeteo = {
  precip_cumul_mm: 'Cumul des précipitations (mm)',
  temp_moy_c: 'Température moyenne (°C)',
  rafale_max_kmh: 'Rafale maximale (km/h)',
  nb_jours_gel: 'Jours de gel',
  nb_jours_canicule: 'Jours de canicule',
  nb_jours_forte_pluie: 'Jours de forte pluie',
  nb_jours_vent_fort: 'Jours de vent fort',
  nb_jours_neige: 'Jours de neige',
}

const auth = useAuthStore()
const villes = ref([])
const filtres = reactive({ ville: '', variableMeteo: 'precip_cumul_mm', debut: '', fin: '' })
const chargement = ref(true)
const generationEnCours = ref(false)
const erreur = ref('')
const resultat = shallowRef(null)
const canvas = ref(null)
let graphique

const formatMois = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatNombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const couleurRetards = '#0369a1'
const couleurMeteo = '#a45113'

function indiceMois(date) {
  const [annee, mois] = date.split('-').map(Number)
  return annee * 12 + mois - 1
}

function afficherMois(indice) {
  return formatMois.format(Date.UTC(Math.floor(indice / 12), indice % 12, 1))
}

const moisManquants = computed(() => resultat.value?.serie.some(({ mois }, index, serie) =>
  index > 0 && indiceMois(mois) - indiceMois(serie[index - 1].mois) > 1,
))

function configurationGraphique({ serie, variableMeteo }) {
  const nomMeteo = variablesMeteo[variableMeteo]
  const segment = {
    borderDash: ({ p0, p1 }) => p1.parsed.x - p0.parsed.x > 1 ? [5, 5] : [],
  }

  return {
    type: 'line',
    data: {
      datasets: [
        {
          label: 'Taux de retard (%)',
          data: serie.map(({ mois, taux_retard }) => ({ x: indiceMois(mois), y: taux_retard * 100 })),
          yAxisID: 'retards',
          borderColor: couleurRetards,
          backgroundColor: couleurRetards,
          segment,
        },
        {
          label: nomMeteo,
          data: serie.map(({ mois, meteo }) => ({ x: indiceMois(mois), y: meteo.valeur })),
          yAxisID: 'meteo',
          borderColor: couleurMeteo,
          backgroundColor: couleurMeteo,
          pointStyle: 'triangle',
          segment,
        },
      ],
    },
    options: {
      locale: 'fr-FR',
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: { type: 'linear', ticks: { precision: 0, maxTicksLimit: 8, callback: afficherMois } },
        retards: {
          type: 'linear',
          position: 'left',
          beginAtZero: true,
          ticks: { color: couleurRetards, callback: (valeur) => `${formatNombre.format(valeur)} %` },
        },
        meteo: {
          type: 'linear',
          position: 'right',
          ticks: { color: couleurMeteo },
          title: { display: true, text: nomMeteo, color: couleurMeteo },
          grid: { drawOnChartArea: false },
        },
      },
      plugins: {
        legend: { labels: { usePointStyle: true } },
        tooltip: { callbacks: { title: ([point]) => afficherMois(point.parsed.x) } },
      },
    },
  }
}

async function chargerVilles() {
  chargement.value = true
  erreur.value = ''

  try {
    villes.value = await getVilles(auth.session.sessionId)
    filtres.ville = villes.value.includes('Lyon') ? 'Lyon' : villes.value[0] ?? ''
  } catch (cause) {
    erreur.value = cause.message
  } finally {
    chargement.value = false
  }
}

async function generer() {
  erreur.value = ''
  const selection = { ...filtres }
  if (selection.debut && selection.fin && selection.debut > selection.fin) {
    erreur.value = 'La date de début doit précéder ou être égale à la date de fin.'
    return
  }

  resultat.value = null
  generationEnCours.value = true

  try {
    const serie = await getEvolution(selection, auth.session.sessionId)
    resultat.value = { ville: selection.ville, variableMeteo: selection.variableMeteo, serie }
  } catch (cause) {
    erreur.value = cause.message
  } finally {
    generationEnCours.value = false
  }
}

watch([canvas, resultat], ([element, donnees]) => {
  graphique?.destroy()
  graphique = element && donnees ? new Chart(element, configurationGraphique(donnees)) : null
}, { flush: 'post' })

onMounted(chargerVilles)
onBeforeUnmount(() => graphique?.destroy())
</script>

<style scoped src="@/assets/analyse.css"></style>

<style scoped>
.graphique {
  position: relative;
  height: clamp(20rem, 50vw, 28rem);
}

.graphique canvas { max-width: 100%; }
</style>
