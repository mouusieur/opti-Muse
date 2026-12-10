// installer/ui/app.js — orchestration des écrans d'installation.
'use strict';

const api = window.setupApi || null;
const $ = (s) => document.querySelector(s);
const setup = $('#setup');

const PHASES = ['prep', 'copy', 'swap', 'shortcuts', 'registry', 'verify'];
const LABELS = {
  prep: 'Préparation…',
  copy: 'Copie des fichiers…',
  swap: 'Cœur opti-Muse…',
  shortcuts: 'Raccourcis…',
  registry: 'Enregistrement Windows…',
  verify: 'Vérification…',
  done: 'Terminé !',
};

let state = { dir: '', version: '1.0.0', existing: false, launch: true, currentPhase: null };

function setScreen(name) {
  setup.dataset.screen = name;
  ['welcome', 'progress', 'done', 'error'].forEach((s) => {
    $('#screen-' + s).hidden = s !== name;
  });
  $('#pane-title').textContent =
    name === 'welcome' ? (state.existing ? 'Mise à jour' : 'Installation') : name === 'progress' ? 'Installation' : name === 'done' ? 'Terminé' : 'Erreur';
  // rejoue l'animation d'apparition
  const el = $('#screen-' + name);
  el.style.animation = 'none';
  void el.offsetHeight;
  el.style.animation = '';
}

function setPhase(phase, pct, detail) {
  state.currentPhase = phase;
  const idx = PHASES.indexOf(phase);
  document.querySelectorAll('#steps .step').forEach((el) => {
    const i = PHASES.indexOf(el.dataset.phase);
    el.classList.toggle('running', el.dataset.phase === phase);
    el.classList.toggle('done', phase === 'done' || (idx >= 0 && i < idx));
  });
  if (typeof pct === 'number') {
    $('#prog-fill').style.width = pct + '%';
    $('#prog-pct').textContent = Math.round(pct) + ' %';
  }
  if (phase && LABELS[phase]) $('#prog-title').textContent = LABELS[phase];
  if (detail != null) $('#prog-detail').textContent = detail;
}

/* ── Confettis de succès ── */
function confetti() {
  const cv = $('#confetti');
  cv.hidden = false;
  const dpr = window.devicePixelRatio || 1;
  cv.width = setup.clientWidth * dpr;
  cv.height = setup.clientHeight * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#c8f751', '#9b8cff', '#ff6b57', '#f2efe6', '#57e1e8'];
  const parts = Array.from({ length: 90 }, () => ({
    x: setup.clientWidth * (0.45 + Math.random() * 0.5),
    y: -20 - Math.random() * 200,
    vx: (Math.random() - 0.5) * 3.4,
    vy: 2.2 + Math.random() * 3.6,
    w: 6 + Math.random() * 8,
    h: 4 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    c: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  (function frame(t) {
    const elapsed = t - t0;
    ctx.clearRect(0, 0, setup.clientWidth, setup.clientHeight);
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (elapsed < 3600) requestAnimationFrame(frame);
    else {
      ctx.clearRect(0, 0, setup.clientWidth, setup.clientHeight);
      cv.hidden = true;
    }
  })(t0);
}

/* ── Progression ── */
function handleProgress(p) {
  if (!p) return;
  if (p.phase === 'error') {
    $('#err-msg').textContent = p.label;
    setScreen('error');
    return;
  }
  if (p.phase === 'done') {
    setPhase('done', 100);
    $('#done-dir').textContent = p.dir || state.dir;
    $('#done-ms').textContent = p.ms ? (p.ms / 1000).toFixed(1) + ' s' : '—';
    $('#done-ver').textContent = 'v' + state.version;
    $('#done-sub').textContent = (p.logs && p.logs.length ? p.logs.join(' · ') : 'opti-Muse est prêt.') + ' Bon réseau !';
    state.exe = p.exe;
    setTimeout(() => {
      setScreen('done');
      confetti();
    }, 420);
    return;
  }
  const detail =
    p.phase === 'copy' || p.phase === 'swap'
      ? p.total ? `${p.current}/${p.total} fichiers` : ''
      : '';
  setPhase(p.phase, p.pct, detail);
}

/* ── Mock (aperçu navigateur sans installateur réel) ── */
async function mockInstall() {
  const seq = [
    { phase: 'prep', pct: 4, ms: 500 },
    { phase: 'copy', pct: 30, ms: 1400, cur: 180, tot: 420 },
    { phase: 'copy', pct: 55, ms: 1100, cur: 340, tot: 420 },
    { phase: 'swap', pct: 70, ms: 800, cur: 3, tot: 5 },
    { phase: 'shortcuts', pct: 86, ms: 550 },
    { phase: 'registry', pct: 94, ms: 450 },
    { phase: 'verify', pct: 98, ms: 400 },
    { phase: 'done', pct: 100, ms: 300 },
  ];
  for (const s of seq) {
    await new Promise((r) => setTimeout(r, s.ms));
    handleProgress({
      phase: s.phase,
      pct: s.pct,
      label: LABELS[s.phase],
      current: s.cur,
      total: s.tot,
      dir: state.dir,
      exe: state.dir + '/opti-Muse.exe',
      logs: ['Raccourci bureau créé', 'Entrée menu Démarrer créée', 'Ajouté aux applications installées'],
      ms: 4800,
    });
  }
}

/* ── Actions ── */
async function startInstall() {
  const opts = {
    dir: state.dir,
    desktop: $('#opt-desktop').checked,
    startMenu: $('#opt-startmenu').checked,
    autostart: $('#opt-autostart').checked,
    launch: $('#opt-launch').checked,
  };
  state.launch = opts.launch;
  setScreen('progress');
  setPhase('prep', 2, '');
  if (api) {
    const res = await api.install(opts);
    if (res && res.ok === false && state.currentPhase !== 'error') {
      $('#err-msg').textContent = res.msg || 'Erreur inconnue.';
      setScreen('error');
    }
  } else {
    await mockInstall();
  }
}

function wire() {
  $('#btn-install').addEventListener('click', startInstall);
  $('#btn-retry').addEventListener('click', () => setScreen('welcome'));
  $('#btn-err-close').addEventListener('click', quit);
  $('#btn-close').addEventListener('click', quit);
  $('#btn-finish').addEventListener('click', quit);

  $('#btn-folder').addEventListener('click', async () => {
    if (!api) {
      $('#dir-path').textContent = 'C:\\Users\\Vous\\AppData\\Local\\Programs\\opti-Muse (démo)';
      state.dir = 'C:\\Users\\Vous\\AppData\\Local\\Programs\\opti-Muse';
      return;
    }
    const r = await api.chooseFolder();
    if (r && r.ok) {
      state.dir = r.path;
      $('#dir-path').textContent = r.path;
    }
  });

  $('#btn-launch').addEventListener('click', async () => {
    if (api && state.exe) {
      await api.launch(state.exe);
    } else {
      $('#done-sub').textContent = 'Démo : le lancement réel est disponible dans l’installateur .exe.';
      quit();
    }
  });

  $('#btn-open-folder').addEventListener('click', async () => {
    if (api) await api.openPath(state.dir);
    else $('#done-sub').textContent = state.dir;
  });
}

async function quit() {
  if (api) await api.close();
  else {
    document.body.innerHTML = `<div style="height:100vh;display:grid;place-items:center;font-family:sans-serif;background:#0d0d12;color:#f2efe6;text-align:center;padding:24px">
      <div><div style="font-size:40px">⚡</div><h2 style="letter-spacing:-.02em">Aperçu de l’installateur</h2>
      <p style="color:#9b98ab;max-width:420px">Cet écran est une simulation navigateur. Le vrai <b>opti-Muse-Setup.exe</b> installe l’application sur votre PC Windows.</p></div></div>`;
  }
}

/* ── Init ── */
async function init() {
  const art = $('.hero-art');
  art.style.backgroundImage = 'url(./hero.png)';
  requestAnimationFrame(() => art.classList.add('ready'));

  if (api) {
    if (api.onProgress) api.onProgress(handleProgress);
    try {
      const st = await api.state();
      state.dir = st.defaultDir;
      state.version = st.version;
      state.existing = st.existing;
    } catch {}
  } else {
    state.dir = 'C:\\Users\\Vous\\AppData\\Local\\Programs\\opti-Muse';
    state.version = '1.0.0';
  }
  $('#ver').textContent = 'v' + state.version;
  $('#dir-path').textContent = state.dir;
  $('#done-dir').textContent = state.dir;
  $('#done-ver').textContent = 'v' + state.version;

  if (state.existing) {
    $('#welcome-kicker').textContent = 'Mise à jour détectée';
    $('#welcome-title').textContent = 'Mettre à jour opti-Muse';
    $('#welcome-sub').textContent = 'Une version est déjà installée. La mise à jour conserve vos réglages et votre historique.';
    $('#btn-install').textContent = 'Mettre à jour →';
    $('#foot-note').textContent = 'Réglages et journaux conservés';
  }
  wire();
  setScreen('welcome');
}

init();
