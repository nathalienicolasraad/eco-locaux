# Eco-Locaux Prospection

Application web et mobile des commerciaux d'Eco-Locaux (projet de formation Oreegami, décembre 2026).

- **Ouvrir l'app** : https://nathalienicolasraad.github.io/eco-locaux/
- Données : Supabase (projet `ecolocaux2026`), protégées par la sécurité ligne à ligne (RLS) : chaque commercial ne voit que son portefeuille.
- Automatisations : n8n (R9, R18, R20 Assistant objections, R21, R22).
- Sur iPhone : ouvrir l'adresse dans Safari, puis Partager › Sur l'écran d'accueil.

La clé visible dans `index.html` est la clé publique de Supabase, prévue pour un navigateur. La clé d'administration reste dans n8n.
