import { getCarouselItems } from './carouselService.js'
import { exigerRole } from './droits.js'

const contentKey = 'nuage-sur-les-rails:home'

const defaultDescription =
  'Ce site croise la régularité mensuelle des TGV (SNCF Open Data) avec la météo historique ' +
  '(Open-Meteo) par ville pour étudier si le temps qu’il fait influence les retards.'

export function getHomeContent() {
  const saved = JSON.parse(localStorage.getItem(contentKey) ?? 'null')

  return {
    description: saved?.description ?? defaultDescription,
    carouselItems: getCarouselItems().map((item, index) => ({
      ...item,
      src: saved?.carouselUrls?.[index] ?? item.src,
    })),
  }
}

export function saveHomeContent(description, carouselUrls, session) {
  exigerRole(session, 'admin')
  const urls = carouselUrls.map((url) => url.trim())

  if (!description.trim() || urls.some((url) => !url)) {
    throw new Error('Renseigne le texte et les trois URL.')
  }

  for (const value of urls) {
    const url = new URL(value, window.location.origin)

    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Utilise une URL HTTP(S) ou un chemin vers une image du site.')
    }
  }

  localStorage.setItem(contentKey, JSON.stringify({
    description: description.trim(),
    carouselUrls: urls,
  }))
}
