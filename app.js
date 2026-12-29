const $ = id => document.getElementById(id);
const nf = new Intl.NumberFormat('lt-LT', {maximumFractionDigits: 0});
const eur = n => nf.format(Math.round(n)) + '\u00a0€';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KW_YEAR = 3.05 * 12;           // ESO 2027 m., € už kW per metus, be PVM
const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');

/* Skaičius, kurio skaitmenys persisuka į naują reikšmę; run() pakyla nuo 0 */
const WIDE = [.68, .42, .57, .59, .62, .59, .62, .56, .6, .625];   // skaitmenų plotis em
function roll(el, n, {even = 0, tail = '€'} = {}) {
  const col = '<b>' + [...'01234567890'].map(d => `<span>${d}</span>`).join('') + '</b>';
  el.innerHTML = Array.from({length: n}, (_, i) => `<i class="off${i < n - 1 && (n - 1 - i) % 3 === 0 ? ' gap' : ''}">${col}</i>`).join('') + '<em></em>';
  el.lastChild.textContent = tail;
  const cells = [...el.querySelectorAll('i')].reverse().map((cell, k) => ({cell, strip: cell.firstChild, pos: 0, vel: 0, to: 0, w: 8.5 - k * .7}));
  let id = 0, last = 0, job = null;
  const put = c => { c.strip.style.transform = `translateY(${-(((c.pos % 10) + 10) % 10) * 100 / 11}%)`; };
  const size = (c, on, w) => { c.cell.classList.toggle('off', !on); c.cell.style.width = on ? w + 'em' : 0; };
  const rise = t => {
    if (job.t0 === undefined) { job.t0 = job.at = t; job.x = 0; }
    const q = Math.min(1, (t - job.t0) / job.ms), x = job.to * (1 - (1 - q) ** 4), v = (x - job.x) / Math.max(1, t - job.at) * 1000;
    job.x = x; job.at = t;
    cells.forEach((c, k) => {
      const p = x / 10 ** k, f = Math.floor(p), low = k ? (x / 10 ** (k - 1)) % 10 : 0;
      c.pos = v / 10 ** k > 18 ? f : k === 0 ? p : f + (v / 10 ** (k - 1) > 18 ? 0 : Math.max(0, low - 9));
      put(c); size(c, k === 0 || p >= 1, .64);
    });
    if (q === 1) { const to = job.to; job = null; cells.forEach((c, k) => { c.pos = c.to = Math.floor(to / 10 ** k) % 10; c.vel = 0; }); set(to); }
  };
  const step = t => {
    if (job) { rise(t); last = t; id = requestAnimationFrame(step); return; }
    const dt = Math.min(.03, Math.max(.001, (t - last) / 1000)); last = t;
    let on = false;
    for (const c of cells) {
      c.vel += (c.w * c.w * (c.to - c.pos) - 2 * c.w * c.vel) * dt; c.pos += c.vel * dt;
      if (Math.abs(c.to - c.pos) < .003 && Math.abs(c.vel) < .02) { c.pos = c.to; c.vel = 0; } else on = true;
      put(c);
    }
    id = on ? requestAnimationFrame(step) : 0;
  };
  const go = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(step); } };
  function set(v) {
    v = Math.max(0, Math.round(v));
    if (job) { cells.forEach(c => { c.pos = ((c.pos % 10) + 10) % 10; c.to = Math.round(c.pos); c.vel = 0; }); job = null; }
    cells.forEach((c, k) => {
      const now = ((c.to % 10) + 10) % 10, d = Math.floor(v / 10 ** k) % 10;
      c.to += (d - now + 15) % 10 - 5;
      size(c, k === 0 || v >= 10 ** k, k < even ? .64 : WIDE[d]);
      if (calm || document.hidden) { c.pos = c.to; c.vel = 0; put(c); }
    });
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', nf.format(v) + '\u00a0' + tail);
    if (!calm) go();
  }
  set.run = (v, ms = 2200) => { if (calm || document.hidden) return set(v); job = {to: Math.round(v), ms}; el.setAttribute('aria-label', nf.format(v) + '\u00a0' + tail); go(); };
  set.busy = () => !!job;
  size(cells[0], true, .64);
  return set;
}

/* Vieną kartą, kai elementas pasirodo ekrane */
const seen = (el, fn, share = .25) => {
  if (calm || !('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, {threshold: share});
  io.observe(el);
};
/* Slankiklis pats nueina nuo a iki b, kol žmogus jo nepaliečia */
function demo(r, a, b, set, ms = 1700) {
  if (calm) return;
  let on = true, t0;
  r.value = a; set();
  const stop = () => { on = false; };
  ['pointerdown', 'keydown', 'focus'].forEach(e => r.addEventListener(e, stop, {once: true}));
  seen(r.closest('section'), () => {
    const step = t => {
      if (!on) return;
      t0 ??= t; const q = Math.min(1, (t - t0) / ms), e = q < .5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2;
      r.value = a + (b - a) * e; set(); if (q < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, .45);
}

/* Raidės susirašo */
function write(el, gap) {
  const text = el.textContent; let i = 0;
  const walk = node => {
    for (const x of [...node.childNodes]) {
      if (x.nodeType === 1) { walk(x); continue; }
      const f = document.createDocumentFragment();
      for (const part of x.textContent.split(/( +)/)) {
        if (!part) continue;
        if (part[0] === ' ') { f.append(' '); continue; }
        const w = document.createElement('span'); w.className = 'w';
        for (const ch of part) { const c = document.createElement('span'); c.className = 'c'; c.style.animationDelay = i++ * gap + 'ms'; c.textContent = ch; w.append(c); }
        f.append(w);
      }
      x.replaceWith(f);
    }
  };
  walk(el); el.setAttribute('aria-label', text);
  for (const x of [...el.children]) x.setAttribute('aria-hidden', 'true');
  el.classList.add('letters');
}
if (!calm && 'IntersectionObserver' in window) {
  const h1 = document.querySelector('h1'); write(h1, 26); h1.classList.add('on');
  document.querySelectorAll('section:not(.hero) h2').forEach(h => { if (h.closest('.doc')) return; write(h, h.closest('.say') ? 20 : 26); seen(h, () => h.classList.add('on'), .3); });
  const low = el => el.getBoundingClientRect().top > innerHeight * .92;
  const show = (el, cls, wait) => {
    if (!low(el)) return;
    el.classList.add(cls); el.style.setProperty('--d', wait + 'ms');
    seen(el, () => { el.classList.add('go'); setTimeout(() => el.classList.remove(cls, 'go'), wait + 1500); }, .12);
  };
  const nth = el => [...el.parentNode.children].filter(x => x.className === el.className && x.tagName === el.tagName).indexOf(el);
  document.querySelectorAll('.fig,.job,.path li,.facts li,.rule .sum,.no details').forEach(el => show(el, 'dl', Math.max(0, nth(el)) * 90));
  document.querySelectorAll('.say p,.figs .in>.small,.rule h3,.who,.big,#kas .btn,.rep .in>p,.play,.cost p,.cost .pull,.cost .keys,.end .pane>div').forEach(el => show(el, 'up', 60));
  document.querySelectorAll('.cols,.years').forEach(el => { if (low(el)) { el.classList.add('grow'); seen(el, () => el.classList.add('go'), .35); } });
  addEventListener('beforeprint', () => document.querySelectorAll('.dl,.up,.grow,.letters').forEach(el => el.classList.remove('dl', 'up', 'grow', 'letters')));
}
document.querySelectorAll('.n').forEach(el => {
  const {to, n, tail} = el.dataset, set = roll(el, +n, {tail}); el.classList.add('roll');
  seen(el, () => set.run(+to, 2400), .5);
});

function glide(draw, ms = 350) {
  let now = 0, id = 0;
  return to => {
    cancelAnimationFrame(id);
    const from = now, t0 = performance.now();
    if (calm || from === to) { now = to; draw(to); return; }
    const step = t => {
      const q = Math.min(1, Math.max(0, (t - t0) / ms));
      now = q < 1 ? from + (to - from) * (1 - (1 - q) ** 3) : to; draw(now);
      if (q < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
  };
}

/* Skaičiuoklė */
if ($('sum')) {
  const show = roll($('sum'), 6), base = $('mail').getAttribute('href').split('?')[0];
  const R = {kw: [10, 1000], kwh: [500, 200000]}, val = {kw: 120, kwh: 5000};
  let mine = false, fresh = true;
  const parse = t => { t = t.replace(/\s/g, ''); if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return Math.round(parseFloat(t.replace(',', '.'))) || 0; };
  const nice = n => { const s = n < 50 ? 1 : n < 200 ? 5 : 10 ** (Math.floor(Math.log10(n)) - 1); return Math.round(n / s) * s; };
  const knob = k => { const [a, b] = R[k], r = $(k + 'R'); r.value = Math.log(Math.min(b, Math.max(a, val[k] || a)) / a) / Math.log(b / a) * 1000; r.setAttribute('aria-valuetext', nf.format(val[k] || 0) + (k === 'kw' ? ' kW' : ' kWh')); fill(r); };
  const put = (id, t) => { if ($(id)) $(id).textContent = t; };
  const letter = extra => {
    $('mail').href = base + '?subject=' + encodeURIComponent('Elektros sąskaita patikrai') + '&body=' +
      encodeURIComponent('Laba diena,\n\nprisegu elektros sąskaitą patikrai.\n\n' + extra + 'Įmonė:\nTelefonas:\n');
  };
  const run = () => {
    const {kw, kwh} = val, on = document.querySelector('[name=shift]:checked'), [hMin, hMax] = on.value.split(',').map(Number);
    const none = !(kw > 0) || !(kwh > 0), odd = !none && kwh > kw * 744;   // 744 val. per mėnesį
    $('sum').style.visibility = none || odd ? 'hidden' : '';
    if (none || odd) {
      put('say', none ? 'Įrašykite abu skaičius' : 'Patikrinkite skaičius');
      put('more', none ? 'Juos rasite elektros sąskaitoje.' : `Su ${nf.format(kw)} kW galia per mėnesį paprastai sunaudojama ne daugiau kaip ${nf.format(kw * 744)} kWh.`);
      ['rW', 'rS', 'rNow', 'rOff', 'rKeep'].forEach(i => put(i, '-')); show(0); letter(''); return;
    }
    const need = h => Math.min(kw, Math.max(5, Math.ceil(kwh / h * 1.15)));
    const lo = kw - need(hMin), hi = kw - need(hMax), mid = Math.round((lo + hi) / 2), r = n => Math.round(n * KW_YEAR / 100) * 100;
    const small = hi < 40;
    if (fresh) show.run(small ? kw * KW_YEAR : r(mid), 2200); else show(small ? kw * KW_YEAR : r(mid));
    fresh = false;
    if (small) {
      put('say', 'Tiek per metus mokate už elektros galią');
      put('more', (mine ? '' : 'Pavyzdys. ') + 'Nemokamai patikrinsime ir galią, ir persiuntimo planą. Nuo 2027\u00a0m. kitas planas gali būti pigesnis.');
    } else {
      put('say', 'Tiek per metus galbūt mokate be reikalo');
      put('more', `${mine ? 'Apytiksliai' : 'Pavyzdys: apytiksliai'} ${lo < 5 ? 'iki' : 'nuo ' + eur(r(lo)) + ' iki'} ${eur(r(hi))}, be PVM.`);
    }
    put('rW', 'apie ' + nf.format(mid) + ' kW'); put('rS', 'apie ' + eur(r(mid)));
    put('rNow', nf.format(kw) + ' kW'); put('rOff', 'apie ' + nf.format(mid) + ' kW'); put('rKeep', 'apie ' + nf.format(kw - mid) + ' kW');
    letter(mine ? `Leistinoji galia: ${kw} kW\nDaugiausia per mėnesį: ${kwh} kWh\nDarbo laikas: ${on.parentNode.textContent.trim()}\n\n` : '');
  };
  for (const k of ['kw', 'kwh']) {
    $(k + 'R').addEventListener('input', e => { mine = true; const [a, b] = R[k]; val[k] = nice(a * (b / a) ** (e.target.value / 1000)); $(k).value = nf.format(val[k]); e.target.setAttribute('aria-valuetext', nf.format(val[k]) + (k === 'kw' ? ' kW' : ' kWh')); fill(e.target); run(); });
    $(k).addEventListener('input', e => { mine = true; val[k] = Math.min(k === 'kw' ? 20000 : 2e7, parse(e.target.value)); knob(k); run(); });
    $(k).addEventListener('blur', () => { if (val[k] > 0) $(k).value = nf.format(val[k]); });
    knob(k);
  }
  document.querySelectorAll('[name=shift]').forEach(i => i.addEventListener('change', () => { mine = true; run(); }));
  run();
}

/* Suma nuo šios dienos vidurnakčio Vilniaus laiku: 8 mln. € per metus, padalyta tolygiai */
if ($('today')) {
  const show = roll($('today'), 5, {even: 1}), rate = 8e6 / (365 * 86400);
  const tf = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Vilnius', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
  const tick = () => {
    const [h, m, s] = tf.format(new Date()).split(':').map(Number), sec = h * 3600 + m * 60 + s;
    return Math.floor(sec * rate);
  };
  seen($('today'), () => { show.run(tick(), 2800); setInterval(() => { if (!show.busy()) show(tick()); }, 1000); }, .4);
}

/* Ataskaitos pavyzdys */
if ($('cols')) {
  const data = [['gruod.', 107.4, '2025-12-18, 08:00'], ['saus.', 109.9, '2026-01-15, 14:00'], ['vas.', 113.1, '2026-02-17, 11:00'], ['kov.', 104.2, '2026-03-06, 13:00'], ['bal.', 92.3, '2026-04-14, 10:00'], ['geg.', 82.9, '2026-05-05, 11:00'], ['birž.', 76.3, '2026-06-04, 13:00'], ['liep.', 85, '2026-07-02, 14:00'], ['rugp.', 80.6, '2026-08-27, 17:00'], ['rugs.', 74.7, '2026-09-28, 17:00'], ['spal.', 89.3, '2026-10-23, 14:00'], ['lapkr.', 93.5, '2026-11-27, 12:00']];
  const top = 270, now = 250, peak = 113.1, d1 = n => n.toLocaleString('lt-LT', {minimumFractionDigits: 1});
  $('cols').innerHTML = data.map(([m, v, t], i) => `<button type="button" style="--h:${v / top * 100}%;--k:${i}" aria-label="${t}: ${d1(v)} kW"></button>`).join('');
  $('mon').innerHTML = data.map(d => `<span>${d[0]}</span>`).join('');
  $('old').style.bottom = now / top * 100 + '%';
  const pick = i => { [...$('cols').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('hit').textContent = `${data[i][2]}: daugiausia ${d1(data[i][1])}\u00a0kW`; };
  [...$('cols').children].forEach((b, i) => { b.addEventListener('click', () => pick(i)); b.addEventListener('pointerenter', () => pick(i)); b.addEventListener('focus', () => pick(i)); });
  pick(2);
  const money = glide(v => { $('save').textContent = eur(v) + ' per metus'; });
  const set = () => {
    const p = +$('keep').value, spare = p - peak, pc = Math.floor(spare / peak * 100);
    $('new').style.bottom = $('cut').style.bottom = p / top * 100 + '%'; $('cut').style.height = (now - p) / top * 100 + '%';
    $('newT').textContent = `Paliekame ${p} kW`; $('keepT').textContent = p + ' kW'; money((now - p) * KW_YEAR); fill($('keep'));
    $('adv').textContent = (pc < 10 ? 'Atsarga per maža: ' : pc <= 20 ? 'Tokios galios ir siūlytume: ' : 'Atsarga didelė, dalį mokate be reikalo: ') + `virš didžiausio poreikio lieka ${pc}\u00a0% atsargos.`;
  };
  $('keep').addEventListener('input', set); set(); demo($('keep'), 250, 131, set, 2000);
}

/* Kaina */
if ($('off')) {
  const draw = glide(k => {
    const s = k * KW_YEAR, us = Math.max(290, s / 4);
    $('you1').textContent = eur(Math.round(s) - Math.round(us)); $('us1').textContent = eur(us);
    $('you2').textContent = $('you3').textContent = eur(s); $('tot').textContent = eur(Math.round(s) * 3 - Math.round(us));
  });
  const set = () => { $('offT').textContent = $('off').value + ' kW'; draw(+$('off').value); fill($('off')); };
  $('off').addEventListener('input', set); set(); demo($('off'), 40, 100, set);
}

/* Adreso kopijavimas ir pagalba, kai pašto programa neatsidaro */
document.querySelectorAll('.copy').forEach(b => b.addEventListener('click', async () => {
  const t = b.dataset.copy, was = b.dataset.was ??= b.textContent;
  try { await navigator.clipboard.writeText(t); } catch {
    const i = document.createElement('textarea'); i.value = t; i.style.cssText = 'position:fixed;opacity:0'; document.body.append(i); i.select(); document.execCommand('copy'); i.remove();
  }
  b.textContent = 'Nukopijuota'; setTimeout(() => { b.textContent = was; }, 1800);
}));
if ($('toast')) {
  let left = false;
  addEventListener('blur', () => { left = true; }); document.addEventListener('visibilitychange', () => { left = true; });
  document.querySelectorAll('a.btn[href^="mailto:"]').forEach(a => a.addEventListener('click', () => { left = false; setTimeout(() => { if (!left) $('toast').hidden = false; }, 1500); }));
  $('toast').querySelector('.x').addEventListener('click', () => { $('toast').hidden = true; });
}

// logotipas pajuda užvedus pelę ir visada pabaigia judesį
document.querySelectorAll('.logo').forEach(l => {
  let busy = 0;
  const hop = () => { if (calm || busy) return; l.classList.add('hop'); busy = setTimeout(() => { l.classList.remove('hop'); busy = 0; }, 1050); };
  l.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') hop(); });
  l.addEventListener('focus', () => { if (l.matches(':focus-visible')) hop(); });
});

/* Temų skaičiuoklės */
const kws = (t, max = 99999) => { t = t.replace(/\s/g, ''); if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(t)) t = t.replace(/\./g, ''); return Math.min(max, Math.max(0, parseFloat(t.replace(',', '.')) || 0)); };
const k1 = n => n.toLocaleString('lt-LT', {maximumFractionDigits: 1});
if ($('vS')) {
  const show = roll($('vS'), 6), run = () => {
    const a = kws($('vL').value), b = kws($('vM').value), over = Math.max(0, Math.round((b - a) * 10) / 10);
    show(a && b ? over * 9.15 : 0);
    $('vSSay').textContent = !a || !b ? 'Įrašykite abu skaičius' : over ? 'Tiek papildomai mokate už tą mėnesį' : 'Leistinosios galios neviršijote';
    $('vSMore').textContent = !a || !b ? 'Juos rasite sąskaitoje arba ESO savitarnoje.' : over ? `Viršyta ${k1(over)} kW x 9,15 €, be PVM.` : `Iki ribos liko ${k1(Math.max(0, a - b))} kW. ` + (a - b >= a * .3 ? 'Jei taip visus metus, dalies galios galbūt nereikia.' : 'Atsarga nedidelė, todėl mažinti galios nesiūlome.');
  };
  ['vL', 'vM'].forEach(i => $(i).addEventListener('input', run)); run();
}
if ($('uS')) {
  const show = roll($('uS'), 7), run = () => {
    const k = kws($('uK').value); show(k * 3.05 * 9);
    $('uSSay').textContent = k ? 'Tiek per metus nemokėtumėte su lengvata' : 'Įrašykite kilovatus';
    $('uSMore').textContent = k ? `${k1(k)} kW x 3,05 € x 9 mėnesiai, be PVM.` : 'Juos rasite sutartyje arba sąskaitoje.';
  };
  $('uK').addEventListener('input', run); run();
}
if ($('mS')) {
  const show = roll($('mS'), 7), run = () => {
    const k = kws($('mK').value); show(k * KW_YEAR);
    $('mSSay').textContent = k ? 'Tiek per metus nebemokėtumėte' : 'Įrašykite kilovatus';
    $('mSMore').textContent = k ? `${k1(k)} kW x 3,05 € x 12 mėnesių, be PVM.` : 'Dabartinė galia minus nauja.';
  };
  $('mK').addEventListener('input', run); run();
}
if ($('gS')) {
  const show = roll($('gS'), 7), eur = n => n.toLocaleString('lt-LT', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}), run = () => {
    const k = kws($('gK').value), e = kws($('gE').value, 1e9), k2 = k.toLocaleString('lt-LT', {maximumFractionDigits: 2}), m = Math.round(k * 305) / 100; show(k * KW_YEAR);
    $('gSSay').textContent = k ? 'Tiek per metus mokate už galią' : 'Įrašykite leistinąją galią';
    $('gSMore').textContent = k ? `${k2} kW x 3,05 € = ${eur(m)} € per mėnesį, be PVM.` + (e >= 1 ? ` Prie kiekvienos sunaudotos kWh tai prideda ${k1(m / e * 100)} ct.` : '') : 'Ją rasite sutartyje arba sąskaitoje.';
  };
  ['gK', 'gE'].forEach(i => $(i).addEventListener('input', run)); run();
}
