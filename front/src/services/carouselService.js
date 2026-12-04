// Service local pour le S3 (sans appel API réseau)
export const getCarouselItems = () => {
  return [
    {
      id: 1,
      src: '/graphiques/causes_retards.png',
      alt: 'Régularité des TER par région',
      title: 'Régularité par Région'
    },
    {
      id: 2,
      src: '/graphiques/evolution_retards.png',
      alt: 'Évolution ponctualité et précipitations',
      title: 'Ponctualité vs Météo'
    },
    {
      id: 3,
      src: '/graphiques/retards_selon_pluie.png',
      alt: 'Impact des intempéries sur les retards',
      title: 'Impact des intempéries'
    }
  ]
}