/* The PT's head. Shared by both apps: decides the kg and the reps, before and during a workout.
   RULE: one weight and one rep goal for ALL sets ("16 kg × 3 × 10"). Never a different number per set.
   All sets at the top of the range → more weight next time. Reps fell apart → next time lighter, again the same for all sets.
   o = {lo,hi,s (full sets), n (sets today), step, add (1 = weight on top of bodyweight), bw, max (heaviest he has), min (lightest, like an empty bar),
        rack (the weights that exist, for kettlebells), easy (no going up today), light, gap (days since last time), gapTxt, calm (a fighter: never to the limit)} */
window.Coach = (() => {
  // how much patience: tested with simulated lifters
  const K = { b0: 0.77, b1: 0.6, ns: 4 };
  const R = v => Math.round(v * 100) / 100, EPS = 1e-6;
  const same = (a, b) => Math.abs(a - b) < EPS, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mean = L => L.reduce((a, b) => a + b, 0) / L.length;
  const base = o => o.add ? (+o.bw || 75) : 0, floorW = o => o.add ? 0 : (o.min || o.step);
  const cap = (w, r, o) => (w + base(o)) * (1 + r / 30);                          // how strong that set was
  const can = (e, w, o) => w + base(o) > 0 ? 30 * (e / (w + base(o)) - 1) : 0;    // reps that strength gives at another weight
  // one weight up or down, on the steps that exist in a gym
  const inc = (w, o) => o.rack ? (o.rack.find(v => v > w + EPS) ?? w) : R(Math.floor(w / o.step + EPS) * o.step + o.step);
  const dec = (w, o) => { const t = o.rack ? ([...o.rack].reverse().find(v => v < w - EPS) ?? w) : R(Math.ceil(w / o.step - EPS) * o.step - o.step); return t < floorW(o) - EPS ? w : t };
  const atMax = (w, o) => o.max != null && w >= o.max - EPS || inc(w, o) <= w + EPS;
  const say = (w, o) => w > 0 ? (o.add ? '+' : '') + R(w) + ' kg' : o.add ? 'bodyweight' : R(w) + ' kg';
  const clean = L => (L || []).filter(s => s && s.r > 0 && s.w != null && !isNaN(s.w));
  /* reps on every set before the next weight: the top of the range. If he tried the next weight lately and it was too heavy, or it is a very big jump, one more first */
  const tried = (w, H, o) => H.slice(-8).some(L => { const r = L.filter(s => same(s.w, inc(w, o))).map(s => s.r); return r.length && mean(r) < o.lo * 0.85 });
  const need = (w, o, H) => { if (w + base(o) <= 0) return o.hi; const t = inc(w, o); return o.hi + (tried(w, H, o) || can(cap(w, o.hi, o), t, o) < o.lo * 0.5 ? 1 : 0) };
  /* too heavy: the sets were well under the minimum, or the last one fell apart */
  const broke = (r, o, f) => mean(r) < o.lo * f;
  /* a lighter weight where every set can reach about the minimum. Always at least one step */
  function down(w, E, o, aim) { let v = w; for (let k = 0; k < 40; k++) { const t = dec(v, o); if (same(t, v)) break; v = t; if (Math.min(...E.map(e => can(e, v, o))) >= aim || !o.add && v <= w * 0.7) break } return v }
  /* the weight he really worked with: most sets, and on a tie the heaviest one that went okay */
  function work(L, o) {
    const by = new Map(); L.forEach(s => by.set(s.w, [...(by.get(s.w) || []), s.r]));
    return [...by].map(([w, r]) => ({ w, r, ok: mean(r) >= o.lo * 0.85 })).sort((a, b) => b.r.length - a.r.length || b.ok - a.ok || (a.ok ? b.w - a.w : a.w - b.w))[0];
  }

  /* H = past workouts, oldest first, each one a list of {w,r} in the order he did them */
  function plan(H, o) {
    H = H.map(clean).filter(L => L.length);
    // one odd set (160 typed for 16, or 0 kg between real sets) is a typo
    H = H.map(L => { if (!o.add && L.some(s => s.w > 0)) L = L.filter(s => s.w > 0); const q = L.map(s => s.w).sort((a, b) => a - b), md = q[Math.floor((q.length - 1) / 2)]; return o.add || L.length < 2 ? L : L.filter(s => s.w <= md * 2.5 + 5) });
    if (!H.length) return null;
    const last = H[H.length - 1], prev = H[H.length - 2], n = o.n || o.s, txt = last.map(s => s.r).join(', '), f0 = last[0];
    const A = work(last, o), P = prev && work(prev, o), N = need(A.w, o, H), m = Math.floor(mean(A.r) + EPS);
    let W = A.w, G, kind = 'push', why = '', tag = '';
    const E = A.r.map(r => cap(A.w, r, o)), at = (w, L = E) => Math.floor(Math.min(...L.map(e => can(e, w, o))) + 0.3), mid = w => Math.floor(mean(E.map(e => can(e, w, o))) + 0.3);
    const whole = last.length >= Math.max(1, o.s - 1) && A.r.length >= Math.max(1, o.s - 1);
    const L4 = H.slice(-K.ns).map(L => work(L, o));
    const flat = L4.length === K.ns && L4.every((x, i) => same(x.w, A.w) && (!i || mean(x.r) <= mean(L4[i - 1].r) + EPS));
    const fresh = P && P.w < A.w - EPS && mean(P.r) >= o.lo;   // he just went up to this weight: give him a fair try
    if (f0.w > A.w + EPS && f0.r < o.lo) {
      // the first set went wrong and he went lighter. If he managed that weight the time before it was a bad day: one step back, not more
      const good = prev && prev.some(s => same(s.w, f0.w) && s.r >= o.lo), t = good ? Math.max(A.w, dec(f0.w, o)) : A.w;
      W = t; G = t > A.w + EPS ? o.lo : clamp(m + 1, o.lo, N); kind = 'down'; tag = 'A bit lighter today';
      why = `${say(f0.w, o)} was too heavy last time (${f0.r} ${f0.r === 1 ? 'rep' : 'reps'} on your first set). Get ${G} on every set here, then you go up again.`;
    } else if (!o.easy && whole && A.r.every(r => r >= N) && !atMax(A.w, o)) {
      W = inc(A.w, o); let k = 1;
      // way too easy: a bigger step
      while (A.r.every(r => r >= o.hi + 2) && !atMax(W, o) && at(inc(W, o)) >= o.lo + (k > 1 ? 2 : 0) && (k < 2 || inc(W, o) - A.w <= (A.w + base(o)) * 0.15)) { W = inc(W, o); k++ }
      if (o.max != null) W = Math.min(W, Math.max(o.max, A.w));
      { const p = at(W); G = !E.every(e => e > 0) ? o.lo : p >= o.lo ? Math.min(p, Math.max(o.lo, o.hi - 1)) : clamp(p + 2, Math.ceil(o.lo * 0.65), o.lo) } kind = 'up'; tag = k > 1 ? 'Too easy: a bigger step up' : 'Level up: more weight';
      why = `You did ${txt} last time. That earned ${say(W, o)}. Fewer reps than last time is normal${G < o.lo ? `, build back up to ${o.lo === o.hi ? o.hi : o.lo + '–' + o.hi}` : ''}.`;
    } else if (broke(A.r, o, fresh ? K.b1 : K.b0) && !(P && same(P.w, A.w) && mean(A.r) > mean(P.r) + EPS) && dec(A.w, o) < A.w - EPS) {
      W = down(A.w, E, o, o.lo - 0.5);
      // a weight that worked lately is the best place to go back to. And one bad day after a good one is only one step
      const ok = H.slice(-8).map(L => work(L, o)).filter(x => x.w < A.w - EPS && x.w > W + EPS && mean(x.r) >= o.lo).sort((a, b) => b.w - a.w)[0]; let g = 0;
      if (ok) { W = ok.w; g = Math.floor(mean(ok.r)) } else if (P && same(P.w, A.w) && mean(P.r) >= o.lo) W = Math.max(W, dec(A.w, o));
      G = clamp(Math.max(mid(W), g), o.lo, o.hi); kind = 'down'; tag = 'Lighter today, same on every set';
      why = `${say(A.w, o)} was too heavy for all your sets last time (${txt}). Get ${G} on every set at ${say(W, o)}, then you go up again.`;
    } else if (!o.easy && flat && dec(A.w, o) < A.w - EPS && ((A.w - dec(A.w, o)) / (A.w + base(o)) <= 0.09 || m < o.lo)) {
      W = dec(A.w, o); while (dec(W, o) < W - EPS && A.w - dec(W, o) <= (A.w + base(o)) * 0.06) W = dec(W, o);
      G = clamp(mid(W), o.lo, o.hi); kind = 'reset'; tag = 'Stuck: step back, then past it';
      why = `4 workouts at ${say(A.w, o)} without one rep more. Go lighter today, get ${G} on every set, then you go past ${say(A.w, o)}.`;
    } else {
      G = atMax(A.w, o) ? m + 1 : clamp(m + 1, 1, N);
      if (A.w + base(o) > 0 && !atMax(A.w, o) && A.r.every(r => r >= N)) G = N;
      if (flat && !o.easy) { kind = 'stuck'; tag = 'Stuck: rest longer'; why = `4 workouts at ${say(A.w, o)} without one rep more. Rest 30–60 s longer between sets and get ${G} on every set.` }
      else {
        // he went all out on the first set and had nothing left for the last one
        const spent = A.r.length > 1 && A.r[0] - A.r[A.r.length - 1] >= 4 && A.r[0] > G, nx = say(inc(A.w, o), o);
        why = `Last time: ${txt}. Same weight, ${G} on every set.` + (spent || !o.calm ? ' ' : '') + (spent ? `Stop at ${G} on the first set, so you have enough left for the last one.` : o.calm ? '' : 'Got more? Do it on the last set.') +
          (atMax(A.w, o) ? ' This is the heaviest you have here, so go slower and add reps.' : ` ${G >= N ? 'Get them all' : `${N} on every set`} and you go up to ${nx}.${N > o.hi ? (tried(A.w, H, o) ? ` ${nx} was too heavy last time, so get a bit stronger here first.` : '') : ''}`);
      }
    }
    // after 3 weeks or more off: about 10–15% lighter. If the next weight down is too big a step, keep the kg and do fewer reps
    if (o.gap >= 21) {
      const f = o.gap >= 35 ? 0.85 : 0.9, w0 = kind === 'up' ? A.w : W, t = (w0 + base(o)) * f - base(o); let w = w0; while (w > t + EPS && dec(w, o) < w - EPS) w = dec(w, o);
      const ok = w < w0 - EPS && w + base(o) >= (w0 + base(o)) * 0.8; if (ok) { W = w; G = clamp(G, 1, o.hi) } else { W = w0; G = Math.max(1, Math.round(Math.min(G, o.hi) * 0.75)) }
      kind = 'back'; tag = 'Back after a break: easier'; why = `${o.gapTxt || `You didn't do this for ${Math.floor(o.gap / 7)} weeks`}, so start ${ok ? 'lighter' : 'with fewer reps'}. It comes back fast.`;
    }
    if (o.max != null && W > o.max + EPS) { W = o.max; G = clamp(mid(W), o.lo, o.hi + 5) }
    if (o.rack && !o.rack.some(v => same(v, W))) { W = [...o.rack].reverse().find(v => v <= W) ?? W; G = clamp(mid(W), o.lo, o.hi); tag = ''; why = `Last time: ${txt} with ${say(A.w, o)}. The closest one you have here is ${say(W, o)}, so ${G} on every set.` }
    G = Math.max(1, Math.round(G));
    const N2 = need(W, o, H), next = ['back', 'stuck'].includes(kind) || o.easy || atMax(W, o) ? '' : `${N2} on every set → ${say(inc(W, o), o)} next time`;
    return { w: Array(n).fill(W), r: Array(n).fill(G), kind, why, tag, next };
  }

  /* during the workout. The plan stays the same for every set, so he gets his chance. Only when a set really fell apart
     (or was far too easy) the weight changes, for all the sets that are left.
     P = plan ({w:[],r:[],kind}), D = sets done ({w,r} or null), same order.
     o.skip[i] = set he skipped, o.own[i] = he typed a weight there himself: the PT doesn't talk about those */
  function live(P, D, o) {
    const n = P.w.length, W = P.w.slice(), G = P.r.slice(); let note = '', j = -1;
    for (let i = 0; i < n; i++) if (D[i] && D[i].r > 0 && D[i].w != null && !isNaN(D[i].w) && (o.add || D[i].w > 0) && !(!o.add && P.w[i] > 0 && D[i].w > P.w[i] * 2.5 + 5)) j = i;
    if (j < 0) return { w: W, r: G, note };
    const d = D[j], e = cap(d.w, d.r, o) * 0.95, goal = P.r[j] || o.lo; let w = d.w, r = goal, say2 = '';
    if (d.r <= Math.min(o.lo, goal) * 0.7 + EPS) {
      w = down(d.w, [e], o, Math.min(o.lo, goal) - 1);
      if (w < d.w - EPS) { r = Math.min(goal, o.hi); say2 = 'down' } else { r = Math.max(1, Math.min(goal, d.r)); say2 = 'floor' }
    } else if (!o.light && P.kind !== 'back' && d.r >= o.hi + 4 && !atMax(d.w, o) && can(e, inc(d.w, o), o) >= o.lo - 0.5) {
      w = inc(d.w, o); while (!atMax(w, o) && inc(w, o) <= d.w * 1.25 && can(e, inc(w, o), o) >= o.lo + 1) w = inc(w, o); if (o.max != null) w = Math.min(w, Math.max(o.max, d.w)); r = clamp(Math.floor(can(e, w, o) + 0.3), o.lo, Math.max(goal, o.lo)); say2 = 'up';
    } else if (!same(d.w, +P.w[j] || 0) && P.w[j] !== '' && P.w[j] != null) r = clamp(Math.floor(can(e, w, o) + 0.3), Math.min(o.lo, goal), Math.max(o.hi, goal));   // he chose another weight: go on with his
    const open = []; for (let i = 0; i < n; i++) { if (D[i]) continue; W[i] = w; G[i] = r; if (i > j && !(o.skip && o.skip[i])) open.push(i) }
    if (say2 && open.length && !(o.own && o.own[open[0]])) {
      const lab = open.length > 1 ? 'the next sets' : open[0] === n - 1 ? 'the last set' : 'the next set', q = `${d.r} ${d.r === 1 ? 'rep' : 'reps'}`;
      note = say2 === 'down' ? `${q} means ${say(d.w, o)} is too heavy today. ${say(w, o)} for ${lab}, aim for ${r}.` : say2 === 'up' ? `${q} was too easy. ${say(w, o)} for ${lab}, aim for ${r}.` : `${q}. Rest a bit longer and aim for ${r}.`;
      note = note.replace(/\. bodyweight/, '. Bodyweight');
    }
    return { w: W, r: G, note };
  }
  /* "16 kg × 3 × 10" */
  function text(P, o) { const q = say(P.w[0], o), n = P.w.length; return q[0].toUpperCase() + q.slice(1) + (n > 1 ? ' × ' + n : ' × 1') + ' × ' + P.r[0] }
  /* no weight, only reps: one number for every set, a bit more than last time on average */
  function reps(last, o) { const L = (last || []).filter(s => s && s.r > 0); if (!L.length) return null; return Array(o.n || o.s).fill(Math.floor(mean(L.map(s => s.r)) + EPS) + 1) }
  return { plan, live, text, reps, say };
})();
