"""Génère les 3 graphiques de la page d'accueil (images dans api/public/graphiques/).

    python scripts/graphiques/generer_tous.py
"""
import graphique_causes
import graphique_evolution
import graphique_pluie

for module in (graphique_pluie, graphique_causes, graphique_evolution):
    print("\n=== " + module.__name__ + " ===")
    module.main()
print("\nLes 3 graphiques ont été générés.")