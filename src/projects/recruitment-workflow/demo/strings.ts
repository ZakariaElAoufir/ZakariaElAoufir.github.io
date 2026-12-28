// Portfolio-side texts around the demo. The tools keep their own language: the sheet in French, Make and Zapier in English.
export const strings = {
  fr: {
    fullscreen: 'Plein écran',
    exitFullscreen: 'Quitter le plein écran',
    scenario: 'Scénario',
    process: 'Traiter les candidatures',
    hourly: 'Passage horaire',
    makeDown: 'Panne de Make (HTTP 503)',
    reset: 'Recommencer',
    pending: (n: number) => `${n} en attente`,
    presets: 'Remplir le formulaire :',
    presetNames: ['Profil qualifié', 'Profil junior (EN)', 'E-mail sans @', 'Poste inconnu', 'Doublon', 'Expérience en texte', 'Expérience illisible', 'Lien caché dans le nom'],
    years: (n: number) => n > 1 ? 'ans' : 'an',
    more: 'Autres scénarios',
    sections: ['Lancer le script', 'Envoyer une candidature', 'Provoquer un incident', 'Démo'],
    processMenu: 'Depuis le menu de la feuille',
    hourlyHint: 'Comme le déclencheur horaire',
    outage: 'Make en panne',
    hoodTitle: 'Le circuit',
    hoodIdle: 'Quatre candidatures attendent dans la feuille. Lancez le traitement depuis le menu « Automatisation » ou le bouton du scénario, puis suivez-les dans Make, Zapier et Gmail.',
    hoodLast: (p: number, s: number, a: number, w: number, r: number) =>
      `Dernier passage : ${p} candidature${p > 1 ? 's' : ''} traitée${p > 1 ? 's' : ''}, ${s} envoyée${s > 1 ? 's' : ''} à Make, ${a} ligne${a > 1 ? 's' : ''} au Journal avec alerte Zapier${w ? `, ${w} en attente d’envoi` : ''}${r ? `, ${r} réessai${r > 1 ? 's' : ''}` : ''}.`,
    hoodNothing: 'Dernier passage : aucune candidature à traiter.',
    stages: [
      ['Google Forms', 'réponses reçues'],
      ['Apps Script', 'candidatures traitées'],
      ['Make', 'scénarios exécutés'],
      ['Gmail', 'e-mails envoyés'],
      ['Journal', 'erreurs consignées'],
      ['Zapier', 'alertes envoyées']
    ],
    tryTitle: 'À essayer',
    steps: {
      form: ['Postuler', 'Dans Formulaire, envoyez une candidature : elle arrive en bas de la feuille, sans statut.'],
      process: ['Traiter', 'Menu Automatisation de la feuille : chaque candidature reçoit son statut et sa date.'],
      make: ['Suivre Make', 'Chaque candidature envoyée prend sa branche du routeur, et les e-mails arrivent dans Gmail.'],
      zapier: ['Voir une alerte', 'Une erreur (e-mail sans @, poste inconnu) part au Journal, et Zapier prévient les RH.'],
      retry: ['Survivre à une panne', 'Activez la panne de Make et traitez : la candidature passe « En attente d’envoi ». Coupez la panne et relancez : elle repart.'],
      dashboard: ['Lire le tableau de bord', 'L’onglet Tableau de bord recalcule ses indicateurs à partir des Exécutions.']
    },
    note: ['Toutes les données sont inventées : ', 'Zakaria Corp, candidats, recruteurs et e-mails', '. Les règles de traitement sont celles du vrai script ; Make, Zapier et Gmail sont reconstitués, et les textes des e-mails aussi.']
  },
  en: {
    fullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
    scenario: 'Scenario',
    process: 'Process the applications',
    hourly: 'Hourly run',
    makeDown: 'Make outage (HTTP 503)',
    reset: 'Start over',
    pending: (n: number) => `${n} waiting`,
    presets: 'Fill the form:',
    presetNames: ['Qualified profile', 'Junior profile (EN)', 'E-mail without @', 'Unknown position', 'Duplicate', 'Experience as text', 'Unreadable experience', 'Link hidden in the name'],
    years: (n: number) => n > 1 ? 'years' : 'year',
    more: 'More scenarios',
    sections: ['Run the script', 'Send an application', 'Cause an incident', 'Demo'],
    processMenu: 'From the sheet’s menu',
    hourlyHint: 'Like the hourly trigger',
    outage: 'Make is down',
    hoodTitle: 'The circuit',
    hoodIdle: 'Four applications are waiting in the sheet. Start the processing from the “Automatisation” menu or the scenario button, then follow them in Make, Zapier and Gmail.',
    hoodLast: (p: number, s: number, a: number, w: number, r: number) =>
      `Last run: ${p} application${p > 1 ? 's' : ''} processed, ${s} sent to Make, ${a} Journal row${a > 1 ? 's' : ''} with a Zapier alert${w ? `, ${w} waiting to be sent` : ''}${r ? `, ${r} retr${r > 1 ? 'ies' : 'y'}` : ''}.`,
    hoodNothing: 'Last run: no application to process.',
    stages: [
      ['Google Forms', 'answers received'],
      ['Apps Script', 'applications processed'],
      ['Make', 'scenario runs'],
      ['Gmail', 'e-mails sent'],
      ['Journal', 'errors logged'],
      ['Zapier', 'alerts sent']
    ],
    tryTitle: 'Things to try',
    steps: {
      form: ['Apply', 'In Formulaire, send an application: it lands at the bottom of the sheet, with no status.'],
      process: ['Process', 'The sheet’s Automatisation menu: each application gets its status and date.'],
      make: ['Follow Make', 'Each application sent takes its branch of the router, and the e-mails land in Gmail.'],
      zapier: ['See an alert', 'An error (e-mail without @, unknown position) goes to the Journal, and Zapier warns HR.'],
      retry: ['Survive an outage', 'Turn on the Make outage and process: the application becomes “En attente d’envoi”. Turn it off and run again: it goes out.'],
      dashboard: ['Read the dashboard', 'The Tableau de bord tab recomputes its figures from the Exécutions.']
    },
    note: ['All the data is invented: ', 'Zakaria Corp, candidates, recruiters and e-mails', '. The processing rules are the real script’s; Make, Zapier and Gmail are rebuilt, and so are the e-mail texts.']
  }
};
export type DemoStrings = typeof strings.fr;
