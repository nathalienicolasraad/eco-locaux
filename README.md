# Eco-Locaux Prospection

Application web et mobile des commerciaux d'Eco-Locaux (projet de formation Oreegami, décembre 2026).

- **Ouvrir l'app** : https://nathalienicolasraad.github.io/eco-locaux/
- **Parcours en 4 espaces** (V3) : Ma journée (tournée proposée, à faire, emails à relire) · Tournée (étapes, briefs de l'IA, visite, objections) · Prospects (portefeuille, fiche, raccourci Email, réserve commune) · Activité (objectifs, visites, entonnoir, objections fréquentes).
- Données : Supabase (projet `ecolocaux2026`), protégées par la sécurité ligne à ligne (RLS) : chaque commercial ne voit que son portefeuille.
- Automatisations : n8n (R23 Tournée du jour, WF3 Emails, R9, R10, R11, R18, R20 Assistant objections, R21, R22).
- Sur iPhone : ouvrir l'adresse dans Safari, puis Partager › Sur l'écran d'accueil.
- Espace manager : `pilotage.html`. Ancienne version (V1) : `v1.html`, conservée sur la branche `v1-ancienne-app`.

La clé visible dans `index.html` est la clé publique de Supabase, prévue pour un navigateur. La clé d'administration reste dans n8n.
