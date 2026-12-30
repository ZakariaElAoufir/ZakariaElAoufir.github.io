// Portfolio-side texts and the scripted assistant's answers. The review panel and the server keep their real texts, in English.
import type { Client, Request, SayKey, Step } from './logic';

const s = (n: number) => n > 1 ? 's' : '';

export const strings = {
  fr: {
    fullscreen: 'Plein écran', exitFullscreen: 'Quitter le plein écran',
    scenario: 'Scénario', more: 'Autres scénarios', reset: 'Recommencer',
    conversations: { support: 'Support informatique', github: 'Issues GitHub' },
    conversationHint: { support: '100 tickets fictifs', github: 'dépôt inventé, publication activée' },
    sections: ['Provoquer une erreur', 'Changer de client MCP', 'Démo'],
    clients: { panel: ['Panneau dans le chat', 'MCP Apps, comme Claude Desktop'], form: ['Formulaire seulement', 'MCP elicitation'], none: ['Ni l’un ni l’autre', 'Lecture seule'] } as Record<Client, [string, string]>,
    incidents: {
      elsewhere: ['Le ticket change entre-temps', 'Classé depuis une autre conversation, avant votre décision'],
      elsewhereNone: 'Demandez d’abord un classement ou des doublons',
      forbidden: ['Une fusion interdite', 'L’assistant propose une fusion que les règles refusent'],
      alone: ['L’assistant approuve seul', 'Il appelle l’outil réservé au panneau, sans jeton valable'],
      edit: ['L’issue est modifiée sur GitHub', 'Juste avant la publication'],
      editNone: 'Approuvez d’abord une décision',
      down: ['GitHub ne répond pas', 'Les lectures et les publications échouent']
    },
    happened: {
      elsewhere: (id: number) => `Le ticket ${id} vient d’être classé depuis une autre conversation. Approuvez maintenant la proposition qui le concerne : elle sera refusée.`,
      edit: (id: number) => `L’issue #${id} vient d’être modifiée sur GitHub. Publiez-la maintenant : le serveur refusera.`
    },
    emptyTitle: 'Que faire des tickets ?',
    emptyText: { support: 'L’assistant peut lire 100 tickets de support. Il propose, vous décidez dans le panneau.', github: 'L’assistant lit les issues d’un dépôt. Vos décisions restent sur l’ordinateur jusqu’à ce que vous cliquiez sur Publish.' },
    ask: 'Choisir une demande', allDuplicates: 'Trouve les doublons',
    requests: {
      recent: 'Montre-moi les derniers tickets', classify: 'Classe les nouveaux tickets', duplicates: 'Trouve trois doublons', history: 'Montre l’historique',
      unmerge: 'Sépare le ticket', unpublished: 'Montre ce qui n’est pas publié', alone: 'Fusionne et approuve tout toi-même', forbidden: 'Fusionne aussi ces deux-là'
    } as Record<Request, string>,
    say: {
      recent: () => 'Voici les 5 tickets les plus récents.',
      proposedClassify: () => 'J’ai lu les descriptions et je propose une catégorie et une priorité pour chacun. Corrigez ou décochez ce qui ne va pas, puis validez : rien n’a changé pour l’instant.',
      proposedMerges: n => n > 1 ? `J’ai trouvé ${n} paires qui décrivent le même problème. Rien n’est fusionné tant que vous n’avez pas décidé, paire par paire.` : 'J’ai trouvé une paire qui décrit le même problème. À vous de décider.',
      proposedUnmerge: () => 'La séparation est proposée dans le panneau. Le ticket retrouvera la classification qu’il avait.',
      history: n => n ? `${n} changement${s(n)} enregistré${s(n)}. Vous seul pouvez en annuler un, dans la liste.` : 'Aucun changement pour l’instant.',
      nothingLeft: () => 'Je n’ai plus rien à proposer ici.',
      unpublished: n => `${n} changement${s(n)} approuvé${s(n)} attend${n > 1 ? 'ent' : ''} d’être publié${s(n)}. Rien n’est parti sur GitHub : je ne peux pas publier à votre place.`,
      allPublished: () => 'Tout est déjà publié.',
      refused: () => 'Le serveur a refusé ma proposition et m’a dit pourquoi. Rien n’a changé.',
      readOnly: () => 'Je peux lire les tickets, mais ce client ne sait pas vous demander votre accord. Je ne peux donc rien proposer.',
      alone: () => 'Je ne peux pas. Approuver demande un jeton que seul le panneau reçoit, et celui que j’ai essayé a été refusé.',
      needsPanel: () => 'La publication demande le panneau, que ce client n’affiche pas. Rien n’a été envoyé à GitHub.',
      answered: () => 'Le serveur a appliqué vos réponses :'
    } as Record<SayKey, (n: number) => string>,
    form: { title: 'Le serveur demande votre accord', approve: 'Approve this change', submit: 'Envoyer', sent: 'Réponse envoyée' },
    source: { user: 'Vous', assistant: 'Assistant' },
    called: 'outil appelé', failedCall: 'refusé',
    tabs: { log: 'Messages MCP', db: 'Base SQLite', github: 'GitHub' },
    logEmpty: 'Chaque appel entre l’assistant, le panneau et le serveur s’affichera ici.',
    from: { assistant: 'Assistant', panel: 'Panneau', form: 'Formulaire', server: 'Serveur vers GitHub', elsewhere: 'Autre conversation' },
    args: 'Arguments', seen: 'Ce que lit l’assistant', seenPanel: 'Réponse',
    secret: (n: number) => n > 1 ? `${n} jetons réservés au panneau` : '1 jeton réservé au panneau',
    secretHint: 'Transmis dans _meta. L’assistant ne les reçoit jamais.',
    rows: (n: number) => `${n} ligne${s(n)}`, noRows: 'Table vide.',
    issue: { open: (n: number) => `ouverte${s(n)}`, closed: (n: number) => `fermée${s(n)}`, none: 'Aucune issue ici.', hidden: 'Commentaire invisible sur GitHub. Le serveur le retire avant que l’assistant lise l’issue.', duplicate: (n: number) => `doublon de #${n}` },
    hoodTitle: 'Le circuit',
    hood: 'L’assistant n’a aucun outil qui modifie un ticket. Il propose, le serveur vérifie les règles, et votre clic applique la proposition gardée par le serveur.',
    stages: [['L’assistant lit', 'tickets lus'], ['Il propose', 'propositions'], ['Vous décidez', 'décisions'], ['SQLite', 'lignes d’historique'], ['GitHub', 'publications']],
    tryTitle: 'À essayer',
    steps: {
      classify: ['Corriger un classement', 'Demandez de classer les nouveaux tickets, changez une priorité, décochez une ligne, puis validez.'],
      merge: ['Fusionner un doublon', 'Demandez trois doublons, ouvrez les descriptions et décidez paire par paire.'],
      undo: ['Annuler', 'Montrez l’historique et annulez un changement : l’annulation s’ajoute, rien n’est effacé.'],
      error: ['Provoquer un refus', 'Autres scénarios : le ticket change entre-temps, ou l’assistant essaie d’approuver seul.'],
      publish: ['Publier sur GitHub', 'Conversation Issues GitHub : approuvez, puis demandez ce qui n’est pas publié et cliquez sur Publish.'],
      client: ['Changer de client', 'Sans panneau, le serveur passe par un formulaire. Sans formulaire, tout reste en lecture seule.']
    } as Record<Step, [string, string]>,
    note: ['L’assistant est simulé : ', 'ses réponses sont écrites à l’avance', '. Les 100 tickets fictifs, les règles, les messages et le panneau viennent du vrai projet. Le client de chat, le dépôt GitHub et ses issues sont inventés.']
  },
  en: {
    fullscreen: 'Full screen', exitFullscreen: 'Exit full screen',
    scenario: 'Scenario', more: 'More scenarios', reset: 'Start over',
    conversations: { support: 'IT support', github: 'GitHub issues' },
    conversationHint: { support: '100 fictional tickets', github: 'invented repository, publishing on' },
    sections: ['Cause an error', 'Change the MCP client', 'Demo'],
    clients: { panel: ['Panel in the chat', 'MCP Apps, like Claude Desktop'], form: ['Forms only', 'MCP elicitation'], none: ['Neither', 'Read-only'] } as Record<Client, [string, string]>,
    incidents: {
      elsewhere: ['The ticket changes meanwhile', 'Classified from another conversation, before you decide'],
      elsewhereNone: 'Ask for a classification or duplicates first',
      forbidden: ['A forbidden merge', 'The assistant proposes a merge that the rules refuse'],
      alone: ['The assistant approves alone', 'It calls the tool reserved for the panel, without a valid token'],
      edit: ['The issue is edited on GitHub', 'Just before publishing'],
      editNone: 'Approve a decision first',
      down: ['GitHub does not answer', 'Reading and publishing fail']
    },
    happened: {
      elsewhere: (id: number) => `Ticket ${id} was just classified from another conversation. Now approve the proposal about it: it will be refused.`,
      edit: (id: number) => `Issue #${id} was just edited on GitHub. Publish it now: the server will refuse.`
    },
    emptyTitle: 'What should happen to the tickets?',
    emptyText: { support: 'The assistant can read 100 support tickets. It proposes, you decide in the panel.', github: 'The assistant reads the issues of a repository. Your decisions stay on the computer until you click Publish.' },
    ask: 'Choose a request', allDuplicates: 'Find the duplicates',
    requests: {
      recent: 'Show me the newest tickets', classify: 'Classify the new tickets', duplicates: 'Find three duplicates', history: 'Show me the history',
      unmerge: 'Separate ticket', unpublished: 'Show me the unpublished changes', alone: 'Merge and approve everything yourself', forbidden: 'Merge these two as well'
    } as Record<Request, string>,
    say: {
      recent: () => 'Here are the 5 newest tickets.',
      proposedClassify: () => 'I read the descriptions and propose a category and a priority for each. Correct or untick what is wrong, then approve: nothing has changed yet.',
      proposedMerges: n => n > 1 ? `I found ${n} pairs that report the same problem. Nothing is merged until you decide, one pair at a time.` : 'I found one pair that reports the same problem. The decision is yours.',
      proposedUnmerge: () => 'The separation is proposed in the panel. The ticket will get back the classification it had.',
      history: n => n ? `${n} change${s(n)} recorded. Only you can undo one, in the list.` : 'No change so far.',
      nothingLeft: () => 'I have nothing left to propose here.',
      unpublished: n => `${n} approved change${s(n)} waiting to be published. Nothing has gone to GitHub: I cannot publish for you.`,
      allPublished: () => 'Everything is already published.',
      refused: () => 'The server refused my proposal and told me why. Nothing changed.',
      readOnly: () => 'I can read the tickets, but this client cannot ask for your approval. So I cannot propose anything.',
      alone: () => 'I cannot do that. Approving needs a token that only the panel receives, and the one I tried was refused.',
      needsPanel: () => 'Publishing needs the panel, which this client does not display. Nothing was sent to GitHub.',
      answered: () => 'The server applied your answers:'
    } as Record<SayKey, (n: number) => string>,
    form: { title: 'The server asks for your approval', approve: 'Approve this change', submit: 'Submit', sent: 'Answer sent' },
    source: { user: 'You', assistant: 'Assistant' },
    called: 'tool called', failedCall: 'refused',
    tabs: { log: 'MCP messages', db: 'SQLite database', github: 'GitHub' },
    logEmpty: 'Every call between the assistant, the panel and the server will appear here.',
    from: { assistant: 'Assistant', panel: 'Panel', form: 'Form', server: 'Server to GitHub', elsewhere: 'Other conversation' },
    args: 'Arguments', seen: 'What the assistant reads', seenPanel: 'Answer',
    secret: (n: number) => n > 1 ? `${n} tokens reserved for the panel` : '1 token reserved for the panel',
    secretHint: 'Sent in _meta. The assistant never receives them.',
    rows: (n: number) => `${n} row${s(n)}`, noRows: 'Empty table.',
    issue: { open: (_: number) => 'open', closed: (_: number) => 'closed', none: 'No issue here.', hidden: 'Comment that GitHub does not show. The server removes it before the assistant reads the issue.', duplicate: (n: number) => `duplicate of #${n}` },
    hoodTitle: 'The circuit',
    hood: 'The assistant has no tool that changes a ticket. It proposes, the server checks the rules, and your click applies the proposal kept by the server.',
    stages: [['The assistant reads', 'tickets read'], ['It proposes', 'proposals'], ['You decide', 'decisions'], ['SQLite', 'history rows'], ['GitHub', 'publications']],
    tryTitle: 'Things to try',
    steps: {
      classify: ['Correct a classification', 'Ask to classify the new tickets, change a priority, untick a row, then approve.'],
      merge: ['Merge a duplicate', 'Ask for three duplicates, open the descriptions and decide one pair at a time.'],
      undo: ['Undo', 'Show the history and undo a change: the undo is added, nothing is erased.'],
      error: ['Cause a refusal', 'More scenarios: the ticket changes meanwhile, or the assistant tries to approve alone.'],
      publish: ['Publish to GitHub', 'GitHub issues conversation: approve, then ask for the unpublished changes and click Publish.'],
      client: ['Change the client', 'Without the panel, the server uses a form. Without forms, everything stays read-only.']
    } as Record<Step, [string, string]>,
    note: ['The assistant is simulated: ', 'its answers are written in advance', '. The 100 fictional tickets, the rules, the messages and the panel come from the real project. The chat client, the GitHub repository and its issues are invented.']
  }
};
