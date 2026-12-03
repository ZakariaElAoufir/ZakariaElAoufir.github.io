# Spec projet : classification d'images OCT de la rétine

> Statut : **implémenté le 2026-12-03**, directement dans Astro.
> Dépôt source public : https://github.com/ZakariaElAoufir/oct-retina-classification

## Le projet réel

Projet académique réalisé seul (2025 – 2026). Un notebook Google Colab entraîne un modèle de classification d'images OCT de la rétine en quatre classes (CNV, DME, DRUSEN, NORMAL), et une application Streamlit (`app.py`) l'utilise sur une image déposée.

- **Données** : jeu Kaggle « Labeled Optical Coherence Tomography (OCT) », 76 515 images d'entraînement, 21 861 de validation, 10 933 de test.
- **Modèle** : MobileNetV2 pré-entraîné sur ImageNet et gelé, `GlobalAveragePooling2D`, `Dropout(0.2)`, `Dense(4, softmax)`. Adam, lots de 16, arrêt anticipé (patience 2) après 4 époques.
- **Résultat** : 89,5 % de précision sur le jeu de test.

Le projet n'est pas dans le CV : les textes du portfolio (`fr.md`, `en.md`, encadrés) ont été rédigés par Claude, à relire par Zakaria.

## Ce que montre le portfolio

| Page | Contenu |
|---|---|
| `/projets/classification-oct/` | En-tête, 3 encadrés, démo sur ordinateur, galerie de 3 captures sur téléphone |
| `/projets/classification-oct/architecture/` | Vue d'ensemble (entraînement et application), stack, 2 diagrammes, 6 choix techniques, limites et pistes |

### La démo

L'interface de `app.py` reproduite dans le site (thème clair de Streamlit, comme la démo AgriGPT), avec une barre de 9 images d'exemple au-dessus et une section « Sous le capot » en dessous.

- Les 9 images viennent de la figure d'exemples du notebook (jeu Kaggle).
- **Les probabilités sont les vraies sorties du modèle**, calculées une fois hors ligne avec `best_model.keras` et le même prétraitement qu'`app.py` (RGB, 224 × 224, ÷ 255). Rien ne tourne dans la page. Résultat : 8 images bien classées sur 9, l'image DRUSEN est prise pour NORMAL, et la démo le montre.
- Déposer sa propre image affiche un message : le modèle ne tourne pas dans la page.
- « Sous le capot » : les 5 étapes de `app.py`, la réponse comparée à l'étiquette du jeu de données, et les vrais résultats d'entraînement (précision de test, 4 époques).

## Fichiers

- `src/projects/classification-oct/` : `project.json`, `architecture.json`, `fr.md`, `en.md`, `demo/` (`OctDemo.tsx`, `data.ts`, `strings.ts`, `demo.css`, `images/`), `diagrams/`, `media/`.
- `tests/oct-demo.test.ts` : prédictions, arrondis et résultats d'entraînement.
