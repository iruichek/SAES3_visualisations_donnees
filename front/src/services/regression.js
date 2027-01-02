// Régression linéaire simple (y = pente * x + ordonnee) et coefficient de Pearson (r).
// Renvoie null s'il y a moins de 3 points ou si la variance d'un axe est nulle.
export function calculerRegression(points) {
  if (!Array.isArray(points) || points.length < 3) return null

  const n = points.length
  let sommeX = 0
  let sommeY = 0
  for (const p of points) {
    sommeX += p.x
    sommeY += p.y
  }
  const moyX = sommeX / n
  const moyY = sommeY / n

  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const p of points) {
    const dx = p.x - moyX
    const dy = p.y - moyY
    sxx += dx * dx
    syy += dy * dy
    sxy += dx * dy
  }

  if (sxx === 0 || syy === 0) return null

  const pente = sxy / sxx
  const ordonnee = moyY - pente * moyX
  const r = sxy / Math.sqrt(sxx * syy)

  return { pente, ordonnee, r }
}
