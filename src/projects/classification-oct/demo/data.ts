// The sample images and what the real model answered for each one.
// The images come from the sample grid of the training notebook (Kaggle "Labeled Optical Coherence Tomography" dataset).
// The probabilities were computed once, offline, by running best_model.keras on each image exactly as app.py does:
// RGB, resized to 224 x 224, divided by 255. Nothing runs in the page.
import oct1 from './images/oct-1.png';
import oct2 from './images/oct-2.png';
import oct3 from './images/oct-3.png';
import oct4 from './images/oct-4.png';
import oct5 from './images/oct-5.png';
import oct6 from './images/oct-6.png';
import oct7 from './images/oct-7.png';
import oct8 from './images/oct-8.png';
import oct9 from './images/oct-9.png';

export const CLASSES = ['CNV', 'DME', 'DRUSEN', 'NORMAL'] as const;
export type OctClass = (typeof CLASSES)[number];
export type Sample = { file: string; src: string; sizeKb: number; truth: OctClass; probs: Record<OctClass, number> };

const sample = (file: string, img: { src: string }, sizeKb: number, truth: OctClass, p: [number, number, number, number]): Sample =>
  ({ file, src: img.src, sizeKb, truth, probs: { CNV: p[0], DME: p[1], DRUSEN: p[2], NORMAL: p[3] } });

export const SAMPLES: Sample[] = [
  sample('oct-1.png', oct1, 44.7, 'CNV', [0.985915, 0.002892, 0.010981, 0.000212]),
  sample('oct-2.png', oct2, 45.1, 'NORMAL', [0.000646, 0.00264, 0.002872, 0.993841]),
  sample('oct-3.png', oct3, 43.7, 'NORMAL', [0.000093, 0.003148, 0.001744, 0.995016]),
  sample('oct-4.png', oct4, 41.4, 'CNV', [0.957124, 0.012762, 0.006743, 0.023371]),
  sample('oct-5.png', oct5, 42.7, 'CNV', [0.725196, 0.000054, 0.274418, 0.000331]),
  sample('oct-6.png', oct6, 36.9, 'NORMAL', [0.001091, 0.004225, 0.002165, 0.992519]),
  sample('oct-7.png', oct7, 27.5, 'NORMAL', [0.146448, 0.101108, 0.280046, 0.472398]),
  sample('oct-8.png', oct8, 38.2, 'DME', [0.082116, 0.721222, 0.002929, 0.193733]),
  sample('oct-9.png', oct9, 38.4, 'DRUSEN', [0.008615, 0.048105, 0.00702, 0.936261])
];

/** np.argmax and np.max, as app.py computes them. */
export function predict(s: Sample) {
  const best = CLASSES.reduce((a, c) => (s.probs[c] > s.probs[a] ? c : a), CLASSES[0]);
  return { predicted: best, score: s.probs[best], correct: best === s.truth };
}

/** Python's f"{x * 100:.2f}%". */
export const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

/** The real results of the notebook. */
export const TRAINING = {
  testAccuracy: 0.8954, testLoss: 0.3021, testImages: 10933,
  epochs: [
    { acc: 0.8374, valAcc: 0.8918, loss: 0.4635, valLoss: 0.3097 },
    { acc: 0.8767, valAcc: 0.899, loss: 0.3504, valLoss: 0.2912 },
    { acc: 0.8801, valAcc: 0.8873, loss: 0.3463, valLoss: 0.3273 },
    { acc: 0.8816, valAcc: 0.8956, loss: 0.341, valLoss: 0.3138 }
  ]
};
