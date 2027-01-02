<template>
  <main class="analyse-page">
    <header class="analyse-header">
      <h1>Météo et retards</h1>
      <p>
        Chaque point représente une ville et un mois : il compare une variable météo au taux
        de retard des TGV (somme des retards / somme des trains prévus).
      </p>
      <p class="rappel"><strong>Rappel :</strong> une corrélation n’est pas une cause.</p>
    </header>

    <section class="panel" aria-label="Filtres">
      <form class="filtres" @submit.prevent="chargerPoints">
        <label>
          Variable météo
          <select v-model="filtres.variableMeteo">
            <option v-for="v in variablesMeteo" :key="v.id" :value="v.id">
              {{ v.libelle }}
            </option>
          </select>
        </label>

        <label>
          Ville (facultative)
          <select v-model="filtres.ville">
            <option value="">Toutes les villes</option>
            <option v-for="nom in villes" :key="nom" :value="nom">{{ nom }}</option>
          </select>
        </label>

        <label>
          Saison
          <select v-model="filtres.saison">
            <option value="">Toutes les saisons</option>
            <option value="hiver">Hiver (déc., janv., févr.)</option>
            <option value="printemps">Printemps (mars à mai)</option>
            <option value="ete">Été (juin à août)</option>
            <option value="automne">Automne (sept. à nov.)</option>
          </select>
        </label>

        <label>
          Année de début
          <input v-model="filtres.anneeDebut" type="number" min="2018" max="2026" placeholder="2018" />
        </label>

        <label>
          Année de fin
          <input v-model="filtres.anneeFin" type="number" min="2018" max="2026" placeholder="2026" />
        </label>

        <button type="submit" :disabled="chargement">Actualiser</button>
      </form>
    </section>

    <section class="panel" aria-live="polite">
      <p v-if="erreur" role="alert" class="erreur">{{ erreur }}</p>
      <p v-else-if="chargement">Chargement des données…</p>
      <p v-else-if="!points.length">Aucune donnée ne correspond à ces filtres.</p>

      <template v-else>
        <p class="resume">
          <strong>{{ points.length }}</strong> point(s) affiché(s).
          <template v-if="regression">
            Coefficient de corrélation <strong>r = {{ formaterNombre(regression.r, 3) }}</strong>
            — droite : <code>y = {{ formaterNombre(regression.pente * 100, 3) }}x + {{ formaterNombre(regression.ordonnee * 100, 2) }}</code> (%)
          </template>
          <template v-else>
            Moins de 3 points (ou dispersion nulle) : la droite de régression n’est pas tracée.
          </template>
        </p>

        <div class="graphique-zone">
          <canvas ref="toile" aria-label="Nuage de points météo et taux de retard" />
        </div>
      </template>
    </section>
  </main>
</template>

<script setup>
import {
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  Legend,
} from 'chart.js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getCorrelation, getVilles } from '@/services/analyseDescriptiveService.js'
import { calculerRegression } from '@/services/regression.js'
import { useAuthStore } from '@/stores/auth.js'

Chart.register(
  ScatterController,
  LineController,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
)

const variablesMeteo = [
  { id: 'precip_cumul_mm', libelle: 'Précipitations cumulées (mm)' },
  { id: 'temp_moy_c', libelle: 'Température moyenne (°C)' },
  { id: 'rafale_max_kmh', libelle: 'Rafale maximale (km/h)' },
  { id: 'nb_jours_gel', libelle: 'Jours de gel' },
  { id: 'nb_jours_canicule', libelle: 'Jours de canicule' },
  { id: 'nb_jours_forte_pluie', libelle: 'Jours de forte pluie' },
  { id: 'nb_jours_vent_fort', libelle: 'Jours de vent fort' },
  { id: 'nb_jours_neige', libelle: 'Jours de neige' },
]

const auth = useAuthStore()
const villes = ref([])
const points = ref([])
const chargement = ref(false)
const erreur = ref('')
const toile = ref(null)
let graphique = null

const filtres = ref({
  variableMeteo: 'precip_cumul_mm',
  ville: '',
  saison: '',
  anneeDebut: '',
  anneeFin: '',
})

const libelleVariable = computed(
  () => variablesMeteo.find((v) => v.id === filtres.value.variableMeteo)?.libelle ?? '',
)

const regression = computed(() =>
  calculerRegression(points.value.map((p) => ({ x: p.valeur_meteo, y: p.taux_retard }))),
)

function formaterNombre(valeur, decimales = 2) {
  return valeur.toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })
}

function detruireGraphique() {
  if (graphique) {
    graphique.destroy()
    graphique = null
  }
}

async function dessinerGraphique() {
  detruireGraphique()
  if (!points.value.length) return

  await nextTick()
  if (!toile.value) return

  const donneesNuage = points.value.map((p) => ({
    x: p.valeur_meteo,
    y: Number((p.taux_retard * 100).toFixed(2)),
    ville: p.ville,
    mois: p.mois,
  }))

  const datasets = [
    {
      label: 'Villes / mois',
      type: 'scatter',
      data: donneesNuage,
      backgroundColor: 'rgba(29, 78, 216, 0.55)',
      pointRadius: 4,
    },
  ]

  if (regression.value) {
    const xs = donneesNuage.map((p) => p.x)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    datasets.push({
      label: `Droite de régression (r = ${formaterNombre(regression.value.r, 3)})`,
      type: 'line',
      data: [
        { x: minX, y: (regression.value.pente * minX + regression.value.ordonnee) * 100 },
        { x: maxX, y: (regression.value.pente * maxX + regression.value.ordonnee) * 100 },
      ],
      borderColor: '#dc2626',
      borderWidth: 2,
      pointRadius: 0,
      fill: false,
    })
  }

  graphique = new Chart(toile.value, {
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label(ctx) {
              const p = ctx.raw
              if (!p.ville) return ctx.dataset.label
              return `${p.ville} (${p.mois}) : ${p.x} | retard ${p.y} %`
            },
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          title: { display: true, text: libelleVariable.value },
        },
        y: {
          type: 'linear',
          title: { display: true, text: 'Taux de retard (%)' },
        },
      },
    },
  })
}

async function chargerPoints() {
  erreur.value = ''
  chargement.value = true
  try {
    points.value = await getCorrelation({ ...filtres.value }, auth.session)
    await dessinerGraphique()
  } catch (cause) {
    points.value = []
    detruireGraphique()
    erreur.value = cause.message
  } finally {
    chargement.value = false
  }
}

watch(
  () => [filtres.value.variableMeteo, filtres.value.ville, filtres.value.saison],
  chargerPoints,
)

onMounted(async () => {
  try {
    villes.value = await getVilles(auth.session)
    await chargerPoints()
  } catch (cause) {
    erreur.value = cause.message
  }
})

onBeforeUnmount(detruireGraphique)
</script>

<style scoped>
.analyse-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 2rem 1.5rem;
  display: grid;
  gap: 1.5rem;
}

.analyse-header h1 {
  margin-bottom: 0.4rem;
}

.rappel {
  color: #475569;
  font-size: 0.95rem;
  margin-top: 0.35rem;
}

.panel {
  background: #ffffff;
  border-radius: 10px;
  padding: 1.25rem 1.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.filtres {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 1rem;
  align-items: end;
}

.filtres label {
  display: grid;
  gap: 0.35rem;
  font-weight: 600;
  font-size: 0.9rem;
}

.filtres select,
.filtres input,
.filtres button {
  padding: 0.5rem 0.65rem;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 0.95rem;
}

.filtres button {
  background: #1d4ed8;
  color: #ffffff;
  border-color: #1d4ed8;
  font-weight: 600;
  cursor: pointer;
}

.resume {
  margin-bottom: 1rem;
  color: #1e293b;
}

.erreur {
  color: #b91c1c;
  font-weight: 600;
}

.graphique-zone {
  position: relative;
  height: 420px;
}
</style>
