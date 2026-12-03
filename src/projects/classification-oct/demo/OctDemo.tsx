// app.py in a browser frame: the same Streamlit page, fed with sample images and the real model's answers for them.
import { useEffect, useRef, useState } from 'react';
import { CLASSES, pct, predict, SAMPLES, TRAINING, type Sample } from './data';
import { strings } from './strings';
import './demo.css';

type Props = { lang: 'fr' | 'en' };
const RUN_MS = 900;
const Icon = ({ name }: { name: string }) => <svg className="i" aria-hidden="true"><use href={`/icons.svg#${name}`} /></svg>;

export default function OctDemo({ lang }: Props) {
  const t = strings[lang];
  const [picked, setPicked] = useState<Sample | null>(null);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState(false);
  const [full, setFull] = useState(false);
  const [drag, setDrag] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    document.body.classList.toggle('demo-locked', full);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); document.body.classList.remove('demo-locked'); };
  }, [full]);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Streamlit reruns the script on upload: "Running..." while the model predicts, then the results. */
  const choose = (s: Sample) => {
    clearTimeout(timer.current);
    setPicked(s); setNotice(false);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRunning(!reduce);
    if (!reduce) timer.current = window.setTimeout(() => setRunning(false), RUN_MS);
  };
  const clear = () => { clearTimeout(timer.current); setPicked(null); setRunning(false); };
  const refuse = () => setNotice(true);

  const result = picked && !running ? predict(picked) : null;

  return (
    <div className="ocd">
      <div className="wide">
        <div className={`window${full ? ' max' : ''}`}>
          <div className="chrome">
            <span className="dots"><i /><i /><i /></span>
            <span className="url">localhost:8501</span>
            <button className="btn small ghost" aria-pressed={full} onClick={() => setFull(f => !f)}>
              <Icon name="layers" />{full ? t.exitFullscreen : t.fullscreen}
            </button>
          </div>
          <div className="suggest">
            <p>{t.samples}</p>
            <div className="list">
              {SAMPLES.map((s, i) => (
                <button key={s.file} className={picked?.file === s.file ? 'on' : ''} aria-pressed={picked?.file === s.file} aria-label={t.sampleLabel(i + 1)} title={s.file} onClick={() => choose(s)}>
                  <img src={s.src} alt="" width={56} height={56} /><span>{i + 1}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="st" lang="fr">
            <div className="st-top" aria-live="polite">{running && <span className="run"><i />Running...</span>}</div>
            <section className="st-main">
              <h1>Classification des Images OCT – Projet Deep Learning</h1>
              <p>Upload une image OCT pour prédire la maladie :</p>
              <p className="st-label">Choisir une image...</p>
              <div className={`drop${drag ? ' over' : ''}`}
                onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                onDrop={e => { e.preventDefault(); setDrag(false); refuse(); }}>
                <svg className="cloud" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.99 5.99 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z" /></svg>
                <div><b>Drag and drop file here</b><small>Limit 200MB per file • JPG, JPEG, PNG</small></div>
                <button className="st-btn" onClick={refuse}>Browse files</button>
              </div>
              {notice && <p className="notice" lang={lang}>{t.noUpload}</p>}
              {picked && (
                <>
                  <div className="file">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm4 18H6V4h7v5h5z" /></svg>
                    <span>{picked.file}</span><small>{picked.sizeKb.toFixed(1)}KB</small>
                    <button aria-label="Retirer le fichier" onClick={clear}>×</button>
                  </div>
                  <figure className="shot">
                    <img src={picked.src} alt="Image OCT chargée" />
                    <figcaption>Image chargée</figcaption>
                  </figure>
                </>
              )}
              {result && picked && (
                <div className="res">
                  <h3>Résultat de la prédiction :</h3>
                  <p><b>Classe prédite : {result.predicted}</b></p>
                  <p><b>Confiance : {pct(result.score)}</b></p>
                  <h3>Probabilités par classe :</h3>
                  {CLASSES.map(c => <p key={c}>{c} : {pct(picked.probs[c])}</p>)}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      <section className="hood" aria-live="polite">
        <h2>{t.hoodTitle}</h2>
        <p>{result ? t.hoodDone : t.hoodIdle}</p>
        <div className="steps">
          {t.steps.map(([title, idle], i) => (
            <div key={title} className={`step${result ? ' done' : ''}`}>
              <span className="n">{i + 1}</span><h3>{title}</h3>
              <p>{result && picked ? t.stepDone[i](i === 4 ? result.predicted : picked.file) : <code>{idle}</code>}</p>
            </div>
          ))}
        </div>
        <div className="panels">
          <div className="panel">
            {result && picked ? (
              <>
                <div className={`verdict ${result.correct ? 'ok' : 'ko'}`}>
                  <span>{t.truth} : <b>{picked.truth}</b></span>
                  <strong>{result.correct ? t.right : t.wrong}</strong>
                </div>
                <div className="bars">
                  {CLASSES.map(c => (
                    <div key={c} className={`bar${c === result.predicted ? ' lead' : ''}${c === picked.truth ? ' truth' : ''}`}>
                      <span className="c">{c}</span>
                      <span className="track"><i style={{ width: `${picked.probs[c] * 100}%` }} /></span>
                      <span className="v">{pct(picked.probs[c])}</span>
                    </div>
                  ))}
                </div>
                {!result.correct && <p className="hint">{t.wrongNote}</p>}
                {result.correct && result.score < 0.6 && <p className="hint">{t.lowNote}</p>}
              </>
            ) : (
              <div className="bars idle">
                {CLASSES.map(c => <div key={c} className="bar"><span className="c">{c}</span><span className="track" /><span className="v">–</span></div>)}
              </div>
            )}
          </div>
          <div className="panel">
            <h3>{t.training}</h3>
            <div className="kpi"><b>{(TRAINING.testAccuracy * 100).toFixed(1).replace('.', lang === 'fr' ? ',' : '.')} %</b><span>{t.testAcc}<br />{TRAINING.testImages.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} {t.testImages}</span></div>
            <table>
              <caption>{t.epochsTitle}</caption>
              <thead><tr><th>{t.epoch}</th><th>{t.trainAcc}</th><th>{t.valAcc}</th></tr></thead>
              <tbody>
                {TRAINING.epochs.map((e, i) => (
                  <tr key={i} className={i === 1 ? 'best' : ''}><td>{i + 1}</td><td>{pct(e.acc)}</td><td>{pct(e.valAcc)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="note">{t.note[0]}<b>{t.note[1]}</b>{t.note[2]}</p>
      </section>
    </div>
  );
}
