// Statistiques descriptives d'une liste de nombres (route .../statistiques).
// Règles (contrat, section 3) :
//  - les valeurs nulles / non numériques sont ignorées
//  - écart-type d'ÉCHANTILLON (division par n-1)
//  - mode = tableau des valeurs les plus fréquentes, ou null si aucune valeur ne se répète
//  - sans donnée : effectif 0 et tout le reste à null
//  - une seule valeur : écart-type null (n-1 = 0)
//  - résultats arrondis à 4 décimales

function arrondir(x) {
  return Math.round(x * 1e4) / 1e4;
}

function calculerStatistiques(valeurs) {
  const v = valeurs.filter((x) => typeof x === 'number' && Number.isFinite(x));
  const n = v.length;

  if (n === 0) {
    return { effectif: 0, moyenne: null, mediane: null, mode: null, ecart_type: null, min: null, max: null };
  }

  const tri = [...v].sort((a, b) => a - b);
  const somme = v.reduce((s, x) => s + x, 0);
  const moyenne = somme / n;

  const milieu = Math.floor(n / 2);
  const mediane = n % 2 === 1 ? tri[milieu] : (tri[milieu - 1] + tri[milieu]) / 2;

  // Mode : on regroupe les valeurs égales à 10 décimales près (évite les écarts de flottants)
  const frequences = new Map();
  for (const x of v) {
    const cle = x.toFixed(10);
    frequences.set(cle, (frequences.get(cle) || 0) + 1);
  }
  const maxFreq = Math.max(...frequences.values());
  const mode = maxFreq === 1
    ? null
    : [...frequences.entries()].filter(([, f]) => f === maxFreq).map(([c]) => arrondir(Number(c))).sort((a, b) => a - b);

  const ecartType = n < 2
    ? null
    : Math.sqrt(v.reduce((s, x) => s + (x - moyenne) ** 2, 0) / (n - 1));

  return {
    effectif: n,
    moyenne: arrondir(moyenne),
    mediane: arrondir(mediane),
    mode,
    ecart_type: ecartType === null ? null : arrondir(ecartType),
    min: arrondir(tri[0]),
    max: arrondir(tri[n - 1]),
  };
}

module.exports = { calculerStatistiques };
