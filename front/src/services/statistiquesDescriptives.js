function histogramme(valeurs, min, max) {
  if (!valeurs.length) return []
  if (min === max) return [{ debut: min, fin: max, effectif: valeurs.length }]

  const nombreClasses = Math.min(8, Math.ceil(Math.sqrt(valeurs.length)))
  const largeur = (max - min) / nombreClasses
  const classes = Array.from({ length: nombreClasses }, (_, index) => ({
    debut: min + index * largeur,
    fin: index === nombreClasses - 1 ? max : min + (index + 1) * largeur,
    effectif: 0,
  }))

  let index = 0
  for (const valeur of valeurs) {
    while (index < nombreClasses - 1 && valeur >= classes[index].fin) index++
    classes[index].effectif++
  }

  return classes
}

export function analyserEnregistrements(enregistrements) {
  const valeurs = enregistrements
    .map(({ valeur }) => valeur)
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  const effectif = valeurs.length
  const min = valeurs[0] ?? null
  const max = valeurs.at(-1) ?? null
  const moyenne = effectif ? valeurs.reduce((total, valeur) => total + valeur, 0) / effectif : null
  const milieu = Math.floor(effectif / 2)
  const mediane = effectif ? (valeurs[milieu] + valeurs[Math.floor((effectif - 1) / 2)]) / 2 : null
  const ecartType = effectif > 1
    ? Math.sqrt(valeurs.reduce((total, valeur) => total + (valeur - moyenne) ** 2, 0) / (effectif - 1))
    : null

  const frequences = new Map()
  let frequenceMax = 1
  for (const valeur of valeurs) {
    const frequence = (frequences.get(valeur) ?? 0) + 1
    frequences.set(valeur, frequence)
    frequenceMax = Math.max(frequenceMax, frequence)
  }
  const mode = frequenceMax > 1
    ? [...frequences.keys()].filter((valeur) => frequences.get(valeur) === frequenceMax)
    : null

  return {
    statistiques: { effectif, moyenne, mediane, mode, ecart_type: ecartType, min, max },
    classes: histogramme(valeurs, min, max),
  }
}
