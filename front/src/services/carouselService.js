// Service local pour le S3 (sans appel API réseau)
export const getCarouselItems = () => {
  return [
    {
      id: 1,
      src: '/graphiques/causes_retards.png',
      alt: 'Graphique en barres des principales causes de retard des TGV',
      title: 'Pourquoi les TGV sont-ils en retard ?',
    },
    {
      id: 2,
      src: '/graphiques/evolution_retards.png',
      alt: 'Courbe d’évolution mensuelle du taux de retard des TGV',
      title: 'La ponctualité des TGV s’améliore-t-elle ?',
    },
    {
      id: 3,
      src: '/graphiques/retards_selon_pluie.png',
      alt: 'Nuage de points des précipitations mensuelles et du taux de retard des TGV',
      title: 'Pluie et retards des TGV : quel lien ?',
    },
  ]
}
