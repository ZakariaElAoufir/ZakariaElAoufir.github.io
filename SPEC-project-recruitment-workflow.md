# Spec projet : automatisation du suivi des candidatures

> Statut : **implémenté le 2026-12-03**, directement dans Astro.
> Mis à jour le 2026-12-28 d'après le commit `2a03c83` du dépôt source (fiabilité des envois).
> Dépôt source public : https://github.com/ZakariaElAoufir/recruitment-workflow-automation

## Le projet réel

Projet personnel réalisé seul (2026). Un Google Sheet relié à un formulaire Google Forms reçoit des candidatures ; un script Google Apps Script les traite (vérification, doublons, qualification), envoie les décisions à un webhook Make qui écrit au candidat et au recruteur, consigne les erreurs dans un onglet Journal que Zapier surveille, et écrit des métriques dans un onglet Exécutions qui alimente un Tableau de bord.

Le nom réel de l'entreprise de l'exercice n'apparaît nulle part : la démo utilise une entreprise fictive, **Zakaria Corp** (demande de Zakaria). Le classeur Excel fourni pour la démo reste hors du dépôt.

Les textes du portfolio (`fr.md`, `en.md`, encadrés) ont été rédigés par Claude, à relire par Zakaria.

## Ce que montre le portfolio

| Page | Contenu |
|---|---|
| `/projets/recruitment-workflow/` | En-tête, 3 encadrés, démo sur ordinateur, galerie de 3 captures sur téléphone |
| `/projets/recruitment-workflow/architecture/` | Vue d'ensemble, stack, 2 diagrammes, 6 choix techniques, limites et pistes |

### La démo

Six onglets de navigateur, comme la démo Home Energy Tracker : **Formulaire** (Google Forms), **Google Sheets** (5 onglets, menu « Automatisation »), **Apps Script** (page Exécutions avec journal), **Make** (canevas webhook, routeur, 5 branches Gmail, historique et contenu des modules), **Zapier** (Zap à 2 étapes et ses exécutions), **Gmail** (messages envoyés).

- **Règles reprises du code** (`demo/logic.ts`, tests dans `tests/rwa-demo.test.ts`) : `validateApplication`, `isDuplicate`, `qualifyCandidate`, `maskEmail`, identifiant `CAND-` + numéro de ligne, envoi à Make des seules décisions Qualifié, À examiner et Poste fermé, réessais sur 429 et 5xx (1 s puis 2 s, 3 tentatives), statut « En attente d'envoi » repris au passage suivant et signalé une seule fois, lecture de l'expérience en texte, nettoyage des textes, arrêt à 4 min 30, écriture des statuts ligne par ligne, Journal, métriques et formules du Tableau de bord.
- **Reconstitué** : les filtres du routeur Make (langue FR ou autre ; poste fermé ; avis au recruteur pour un profil qualifié), le texte des e-mails, Zapier déclenché immédiatement au lieu d'un relevé périodique.
- **Scénario** : traitement par le menu ou le passage horaire, panne de Make (HTTP 503), 8 candidatures prêtes à envoyer par le formulaire.

## Fichiers

- `src/projects/recruitment-workflow/` : `project.json`, `architecture.json`, `fr.md`, `en.md`, `demo/` (`RwaDemo.tsx`, `logic.ts`, `strings.ts`, `demo.css`), `diagrams/`, `media/`.
- `tests/rwa-demo.test.ts`.
