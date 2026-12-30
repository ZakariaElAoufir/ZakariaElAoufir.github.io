# Spec projet : Ticket Triage MCP

> Statut : **implémenté le 2026-12-30**, directement dans Astro, d'après le commit `127eead` du dépôt source.
> Dépôt source public : https://github.com/ZakariaElAoufir/ticket-triage-mcp

## Le projet réel

Projet personnel réalisé seul (décembre 2026). Un serveur MCP en TypeScript permet à un assistant IA de lire des tickets de support et de proposer des catégories, des priorités et des fusions de doublons. L'assistant n'a aucun outil qui modifie un ticket : l'utilisateur décide dans un panneau React affiché dans le chat (MCP Apps), ou dans un formulaire. Les tickets sont 100 exemples fictifs ou les issues d'un dépôt GitHub, et la publication sur GitHub est une seconde décision.

Les textes du portfolio (`fr.md`, `en.md`, encadrés, carte) ont été rédigés par Claude, à relire par Zakaria.

## Ce que montre le portfolio

| Page | Contenu |
|---|---|
| `/projets/ticket-triage-mcp/` | En-tête, 3 encadrés, démo sur ordinateur, galerie de 4 captures sur téléphone |
| `/projets/ticket-triage-mcp/architecture/` | Vue d'ensemble, stack, 3 diagrammes, 6 choix techniques, limites et pistes |

Le projet est sur l'accueil à la place d'AgriGPT (choix de Zakaria). `order: 3.5` lui donne la position qu'avait AgriGPT, sans renuméroter les autres.

### La démo

Deux conversations, **Support informatique** (100 tickets) et **Issues GitHub** (dépôt inventé, publication activée). À gauche le chat et ses panneaux ; à droite les messages MCP, les tables SQLite et les issues GitHub.

- **Repris du dépôt** : les 100 tickets (`tickets.json`), les 15 paires de doublons et les catégories du corrigé, les règles et leurs messages (`demo/store.ts`), le panneau et ses textes en anglais (`demo/Panels.tsx`), les formulaires, les étapes de publication. Une comparaison faite une fois avec le vrai serveur compilé, sur 3 000 décisions aléatoires (classer, fusionner, séparer, annuler), a donné les mêmes réponses, les mêmes tickets et le même historique.
- **Reconstitué** : le client de chat, le dépôt `zakaria-corp/demo-shop` et ses 9 issues, l'horloge (2 minutes par demande), le journal des messages, simplifié.
- **Écrit à l'avance** (`demo/knowledge.ts`, `demo/strings.ts`) : les réponses de l'assistant, les priorités et les raisons des fusions. Aucune IA n'est appelée.
- **Erreurs à provoquer** : ticket modifié entre-temps, fusion interdite, approbation tentée par l'assistant, issue modifiée sur GitHub, GitHub injoignable, client sans panneau ou sans formulaire.
- **Écart voulu** : dans le vrai panneau d'historique, d'après la lecture du code, le message « This list is from earlier » s'affiche dès qu'un changement ne peut pas être annulé (son jeton vide est considéré comme expiré). La démo ne l'affiche que pour une liste vraiment ancienne.

## Fichiers

- `src/projects/ticket-triage-mcp/`, `tests/ttm-demo.test.ts`, `scripts/capture-ticket-triage.mjs`.
- Logos ajoutés : `typescript`, `nodejs`, `mcp`, `vite`, `vitest`, `githubactions`. Compétences ajoutées : TypeScript, Node.js, MCP, Vite, Vitest, GitHub Actions.
