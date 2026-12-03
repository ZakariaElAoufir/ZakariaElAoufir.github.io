import { describe, expect, it } from 'vitest';
import { CLASSES, pct, predict, SAMPLES, TRAINING } from '../src/projects/classification-oct/demo/data';

describe('OCT demo, the real model’s answers', () => {
  it('gives each sample four probabilities that add up to 1', () => {
    expect(SAMPLES).toHaveLength(9);
    for (const s of SAMPLES) {
      expect(Object.keys(s.probs)).toEqual([...CLASSES]);
      expect(Object.values(s.probs).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
    }
  });

  it('predicts like app.py: argmax for the class, max for the confidence', () => {
    const dme = predict(SAMPLES[7]);
    expect(dme).toEqual({ predicted: 'DME', score: 0.721222, correct: true });
    expect(pct(dme.score)).toBe('72.12%');
  });

  it('keeps the real result of the samples, error included', () => {
    const results = SAMPLES.map(predict);
    expect(results.filter(r => r.correct)).toHaveLength(8);
    const miss = SAMPLES.find(s => !predict(s).correct)!;
    expect([miss.truth, predict(miss).predicted]).toEqual(['DRUSEN', 'NORMAL']);
    expect(new Set(SAMPLES.map(s => s.truth))).toEqual(new Set(CLASSES));
  });

  it('reports the notebook’s training results', () => {
    expect(TRAINING.testAccuracy).toBe(0.8954);
    expect(TRAINING.epochs).toHaveLength(4);
    const best = TRAINING.epochs.reduce((a, e, i, all) => (e.valLoss < all[a].valLoss ? i : a), 0);
    expect(best).toBe(1);
  });
});
