# Portfolio de Zakaria El Aoufir

Site statique (Astro 5, îlots React, Tailwind v4, FR et EN) qui présente le parcours et les projets de Zakaria, chacun avec une démo interactive et une page Architecture.
En ligne sur https://zakariaelaoufir.github.io. Pour ajouter un projet ou mettre une démo à jour : skill `ajouter-projet`.
Les décisions de contenu et de design sont dans `SPEC.md`, celles d'un projet dans `SPEC-project-<slug>.md`. En cas de désaccord avec ce fichier, la demande la plus récente de Zakaria l'emporte.

## Travailler avec Zakaria

- Répondre en français, simplement.
- Un projet à la fois. Zakaria relit sur le serveur local **avant** tout commit.
- Finir chaque réponse par « **Prochaine étape :** » : ce qui sera fait ensuite, pour qu'il confirme.
- Dire ce qui n'a pas été vérifié, et ce qui est simulé ou reconstitué dans une démo.

## Limites

**Demander d'abord** : mettre en ligne, publier un nouveau projet (`published: true`), ajouter une dépendance, modifier le déploiement, afficher une donnée personnelle (téléphone, adresse).

**Jamais** :
- de backend, de base de données ou d'appel à une API externe : tout est simulé dans la page ;
- de secret, ni de code d'un dépôt privé, dans ce dépôt : il est public, ce fichier aussi ;
- de contenu inventé sur le parcours ; le texte des stages reprend celui du CV, mot pour mot ;
- de données de vraies personnes, de nom de client ni de logo d'employeur dans une démo : comptes fictifs, et « Zakaria Corp » quand il faut une entreprise ;
- d'emoji ;
- de suppression définitive d'un fichier de Zakaria (Corbeille seulement), ni de `npm audit fix --force`.

## Commandes

```
npm ci               # si node_modules a disparu (dossier synchronisé par OneDrive)
npm run dev          # http://localhost:4321
npm run check        # types et schémas
npm test             # règles des démos, parité FR / EN
npm run build        # arrêter le serveur de développement avant
```

Scripts (ceux qui ouvrent Chrome demandent d'abord `npm i --no-save puppeteer-core@23`) :

| Script | Rôle |
|---|---|
| `scripts/check-sources.mjs` | Dit quelles démos sont en retard sur leur dépôt ; `--mark <slug>` une fois la démo à jour |
| `scripts/check-page.mjs <slug>` | Contrôle les pages d'un projet : FR et EN, PC et téléphone |
| `scripts/render-diagrams.mjs src/projects/<slug>` | Dessine les `.mmd` en `.svg` |
| `scripts/capture-*.mjs` | Joue une démo et la photographie (un script par projet) |

## Où sont les choses

- `src/projects/<slug>/` : tout ce qui concerne un projet. Il apparaît seul dans le catalogue et sur ses pages. `featured: true` + `card` le met sur l'accueil, qui en montre **trois**.
- `src/content/` : profil, formation, expériences, compétences, certifications, en JSON validés par `src/content.config.ts`. Dans la description du profil, `**mot**` s'affiche en gras.
- `src/i18n/{fr,en}.json` : textes de l'interface. Aucun texte affiché en dur, toujours FR et EN ensemble.
- `public/logos/` (logos des technologies), `public/icons.svg` (icônes), `public/cv/` (CV fournis par Zakaria).
- `src/styles/global.css` : couleurs et formes « Nuit pixel ». Réutiliser `.btn`, `.px-frame`, `.big` et les variables, sans créer un nouveau style.

## Pièges déjà rencontrés

- **Noms de classes** : le CSS global définit déjà `top`, `big`, `btn`, `links`… Dans une démo, tout placer sous une classe racine et préfixer ses classes.
- **Serveur** : un seul à la fois. Si le port 4321 répond, l'utiliser ; un deuxième serveur casse les îlots React du premier.
- **Captures** : écrire dans `.captures/`, puis copier dans `media/` ; écrire dans `src/` recharge la page en plein travail. Un seul onglet Chrome par script, sinon les captures bloquent.
- **Téléphone** : la description de l'accueil doit se lire sans défiler. Vérifier la hauteur aussi, pas seulement la largeur.
- **Liens** : contrôler tous les liens d'une page ou d'un README, pas seulement les images.
- **Logo refait à la main** : le regarder en grand avant de le montrer.

## Git et mise en ligne

- Travailler sur la branche `direction-artistique`, avec des messages de commit en français.
- Tout push sur `main` met le site en ligne : seulement quand Zakaria le demande.
- Avant de pousser : `check`, `test` et `build` passent, et `main` n'a pas de commit absent de la branche.

```
git push origin direction-artistique
git push origin direction-artistique:main
```

- Attendre la fin du déploiement, puis ouvrir les pages changées en ligne avant de dire que c'est bon.
- Le profil GitHub est un autre dépôt, `ZakariaElAoufir/ZakariaElAoufir`, cloné à côté de celui-ci dans `github-profile`. Ses images et son README sont générés par son dossier `tools/`.
