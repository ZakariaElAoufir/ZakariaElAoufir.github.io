// Portfolio-side texts around the demo. The application itself stays in French, as app.py really is.
export const strings = {
  fr: {
    samples: 'Images d’exemple',
    sampleLabel: (n: number) => `Image ${n}`,
    fullscreen: 'Plein écran',
    exitFullscreen: 'Quitter le plein écran',
    noUpload: 'Démo statique : le modèle ne tourne pas dans cette page, il ne peut donc pas analyser votre propre image. Choisissez une image d’exemple au-dessus.',
    hoodTitle: 'Sous le capot',
    hoodIdle: 'Choisissez une image : chaque étape que fait app.py s’affiche ici. Les probabilités sont celles que le vrai modèle a données pour cette image, calculées à l’avance.',
    hoodDone: 'Le vrai modèle a analysé cette image. L’étiquette du jeu de données permet de vérifier sa réponse.',
    steps: [
      ['Lecture', 'Image.open(…).convert("RGB")'],
      ['Redimensionnement', 'image.resize((224, 224))'],
      ['Normalisation', 'np.array(image) / 255.0'],
      ['MobileNetV2', 'Extraction des caractéristiques, poids gelés'],
      ['Classification', 'Dense(4, softmax), puis argmax']
    ],
    stepDone: [
      (f: string) => `${f} lue en couleurs RGB.`,
      () => 'Tenseur (1, 224, 224, 3), comme à l’entraînement.',
      () => 'Valeurs ramenées entre 0 et 1.',
      () => 'Carte 7 × 7 × 1280, moyennée en 1280 valeurs.',
      (c: string) => `4 probabilités, la plus haute : ${c}.`
    ],
    truth: 'Étiquette du jeu de données',
    right: 'Prédiction correcte',
    wrong: 'Erreur du modèle',
    wrongNote: 'Le modèle se trompe sur cette image : c’est l’une des limites notées dans la page Architecture.',
    lowNote: 'Bonne réponse, mais avec peu de confiance : les autres classes restent proches.',
    training: 'Résultats de l’entraînement',
    testAcc: 'Précision sur le jeu de test',
    testImages: 'images de test',
    epochsTitle: 'Arrêt anticipé après 4 époques, poids de l’époque 2 restaurés',
    epoch: 'Époque',
    trainAcc: 'Entraînement',
    valAcc: 'Validation',
    note: ['Les images viennent du jeu de données Kaggle utilisé pour l’entraînement. ', 'Les probabilités affichées sont les vraies sorties du modèle', ', calculées une fois pour chaque image.']
  },
  en: {
    samples: 'Sample images',
    sampleLabel: (n: number) => `Image ${n}`,
    fullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
    noUpload: 'Static demo: the model does not run in this page, so it cannot analyse your own image. Pick a sample image above.',
    hoodTitle: 'Under the hood',
    hoodIdle: 'Pick an image: every step app.py takes shows up here. The probabilities are the ones the real model gave for that image, computed beforehand.',
    hoodDone: 'The real model analysed this image. The dataset label lets you check its answer.',
    steps: [
      ['Reading', 'Image.open(…).convert("RGB")'],
      ['Resizing', 'image.resize((224, 224))'],
      ['Normalisation', 'np.array(image) / 255.0'],
      ['MobileNetV2', 'Feature extraction, frozen weights'],
      ['Classification', 'Dense(4, softmax), then argmax']
    ],
    stepDone: [
      (f: string) => `${f} read in RGB colours.`,
      () => 'Tensor (1, 224, 224, 3), as in training.',
      () => 'Values brought between 0 and 1.',
      () => '7 × 7 × 1280 feature map, averaged into 1280 values.',
      (c: string) => `4 probabilities, the highest: ${c}.`
    ],
    truth: 'Dataset label',
    right: 'Correct prediction',
    wrong: 'Model error',
    wrongNote: 'The model gets this image wrong: one of the limits listed on the Architecture page.',
    lowNote: 'Right answer, but with little confidence: the other classes stay close.',
    training: 'Training results',
    testAcc: 'Accuracy on the test set',
    testImages: 'test images',
    epochsTitle: 'Early stopping after 4 epochs, weights of epoch 2 restored',
    epoch: 'Epoch',
    trainAcc: 'Training',
    valAcc: 'Validation',
    note: ['The images come from the Kaggle dataset used for training. ', 'The probabilities shown are the model’s real outputs', ', computed once for each image.']
  }
};
export type DemoStrings = typeof strings.fr;
