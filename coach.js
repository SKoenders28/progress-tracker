/* The PT's head. Shared by both apps: decides the kg and the reps, before and during a workout.
   RULE: one weight and one rep goal for ALL sets ("16 kg × 3 × 10"). Never a different number per set.
   All sets at the top of the range → more weight next time.
   Reps fell: the FIRST set tells why. First set good, later ones drop = tired → same weight, more rest. First set already low = too heavy → lighter.
   Rested longer and it still drops → lighter. One bad day after a good one doesn't count.
   o = {lo,hi,s (full sets), n (sets today), step, add (1 = weight on top of bodyweight), bw, max (heaviest he has), min (lightest, like an empty bar),
        rack (the weights that exist, for kettlebells), easy (no going up today), light, gap (days since last time), gapTxt, rest (normal rest in seconds), calm (a fighter: never to the limit)} */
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
  const clean = L => { const q = (L || []).filter(s => s && s.r > 0 && s.w != null && !isNaN(s.w)); q.rest = L && L.rest; q.tough = L && L.tough; return q };   // L.rest = the rest he had as plan that day, s.z = what he really rested
  /* rest: 3 minutes is the most that still helps, small exercises 2:30 */
  const capR = o => Math.max(o.rest || 0, (o.rest || 0) <= 75 ? 150 : 180), q15 = v => Math.round(v / 15) * 15, mm = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const tiredR = (r, lo) => r.length > 1 && r[0] >= lo && Math.min(...r) < lo && r[0] - Math.min(...r) >= 2;
  const realRest = L => { const z = L.slice(1).map(s => s.z).filter(v => v > 0).sort((a, b) => a - b); return z.length ? z[Math.floor((z.length - 1) / 2)] : 0 };
  /* what to do with the rest when he was strong at first and then tired. null = resting more is no longer the answer */
  function restFix(L, r, o) {
    if (!o.rest) return null; const now = Math.max(o.rest, L.rest || 0), z = realRest(L);
    if (z && z < now * 0.65) return { rest: now, real: z };
    if (now > o.rest && r[r.length - 1] >= o.lo) return { rest: now, from: o.rest };
    return now < capR(o) ? { rest: Math.min(capR(o), q15(now + (Math.min(...r) <= o.lo * 0.7 ? 45 : 30))), from: now } : null;
  }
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
    H = H.map(L0 => { let L = L0; const out = (L => { if (!o.add && L.some(s => s.w > 0)) L = L.filter(s => s.w > 0); const q = L.map(s => s.w).sort((a, b) => a - b), md = q[Math.floor((q.length - 1) / 2)]; return o.add || L.length < 2 ? L : L.filter(s => s.w <= md * 2.5 + 5) })(L); out.rest = L0.rest; out.tough = L0.tough; return out });
    if (!H.length) return null;
    const last = H[H.length - 1], prev = H[H.length - 2], n = o.n || o.s, txt = last.map(s => s.r).join(', '), f0 = last[0];
    const A = work(last, o), P = prev && work(prev, o), N = need(A.w, o, H), m = Math.floor(mean(A.r) + EPS);
    let W = A.w, G, kind = 'push', why = '', tag = '';
    const E = A.r.map(r => cap(A.w, r, o)), at = (w, L = E) => Math.floor(Math.min(...L.map(e => can(e, w, o))) + 0.3), mid = w => Math.floor(mean(E.map(e => can(e, w, o))) + 0.3);
    const whole = last.length >= Math.max(1, o.s - 1) && A.r.length >= Math.max(1, o.s - 1);
    const L4 = H.slice(-K.ns).map(L => work(L, o));
    const flat = L4.length === K.ns && L4.every((x, i) => same(x.w, A.w) && (!i || mean(x.r) <= mean(L4[i - 1].r) + EPS));
    const fresh = P && P.w < A.w - EPS && mean(P.r) >= o.lo;   // he just went up to this weight: give him a fair try
    let rest = o.rest ? Math.max(o.rest, last.rest || 0) : 0;
    const tired = !o.easy && same(f0.w, A.w) && tiredR(A.r, o.lo), fix = tired ? restFix(last, A.r, o) : null, sameP = P && same(P.w, A.w);
    const longer = tired && !fix && rest > o.rest && Math.min(...A.r) <= o.lo * 0.7 && !(sameP && mean(A.r) > mean(P.r) + EPS);   // rested longer, no help
    { const z = realRest(last); if (rest > o.rest && !tired && z && z < rest * 0.8 && Math.min(...A.r) >= o.lo) rest = Math.max(o.rest, q15(z)) }
    const Q3 = H[H.length - 3] ? work(H[H.length - 3], o) : null, bad2 = sameP && Q3 && same(Q3.w, A.w) && mean(Q3.r) >= o.lo && broke(P.r, o, K.b0) && broke(A.r, o, K.b0);   // two bad days in a row after good ones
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
    } else if (last.tough && sameP && !o.easy && mean(P.r) >= o.lo && mean(A.r) < mean(P.r) - 0.5) {
      G = clamp(Math.floor(mean(P.r) + EPS), o.lo, N); kind = 'bad'; tag = 'Last time doesn\u2019t count';
      why = `Last time you had ${last.tough} first, so fewer reps is normal (${txt}). Same weight, ${G} on every set, like the time before.`;
    } else if (fix) {
      G = clamp(Math.max(m + 1, o.lo), 1, N); rest = fix.rest; kind = 'rest'; tag = fix.real ? 'Take your full rest' : 'Same weight, rest longer';
      why = `Last time: ${txt}. Your first set was good, so the weight is fine. You were just tired. ` + (fix.real ? `You only rested about ${mm(q15(fix.real))}. Take the full ${mm(rest)} and get ${G} on every set.` : `Rest ${mm(rest)} instead of ${mm(fix.from)} and get ${G} on every set.`);
    } else if (broke(A.r, o, K.b0) && !longer && sameP && mean(P.r) >= o.lo && !o.easy) {
      G = clamp(Math.floor(mean(P.r) + EPS), o.lo, N); kind = 'bad'; tag = 'One bad day doesn\u2019t count';
      why = `Last time was not your day (${txt}, and ${P.r.join(', ')} the time before). That happens. Same weight, ${G} on every set. If it happens again, you go lighter.`;
    } else if ((longer || bad2 || broke(A.r, o, fresh ? K.b1 : K.b0) && !(P && same(P.w, A.w) && mean(A.r) > mean(P.r) + EPS)) && dec(A.w, o) < A.w - EPS) {
      W = down(A.w, E, o, o.lo - 0.5);
      // a weight that worked lately is the best place to go back to. And one bad day after a good one is only one step
      const ok = H.slice(-8).map(L => work(L, o)).filter(x => x.w < A.w - EPS && x.w > W + EPS && mean(x.r) >= o.lo).sort((a, b) => b.w - a.w)[0]; let g = 0;
      if (ok) { W = ok.w; g = Math.floor(mean(ok.r)) } else if (P && same(P.w, A.w) && mean(P.r) >= o.lo) W = Math.max(W, dec(A.w, o));
      G = clamp(Math.max(mid(W), g), o.lo, o.hi); kind = 'down'; tag = 'Lighter today, same on every set';
      why = (longer ? `You rested longer and your reps still dropped (${txt}), so it\u2019s the weight.` : `${say(A.w, o)} was too heavy last time (${txt}).`) + ` Get ${G} on every set at ${say(W, o)}, then you go up again.`;
    } else if (!o.easy && flat && dec(A.w, o) < A.w - EPS && ((A.w - dec(A.w, o)) / (A.w + base(o)) <= 0.09 || m < o.lo)) {
      W = dec(A.w, o); while (dec(W, o) < W - EPS && A.w - dec(W, o) <= (A.w + base(o)) * 0.06) W = dec(W, o);
      G = clamp(mid(W), o.lo, o.hi); kind = 'reset'; tag = 'Stuck: step back, then past it';
      why = `4 workouts at ${say(A.w, o)} without one rep more. Go lighter today, get ${G} on every set, then you go past ${say(A.w, o)}.`;
    } else {
      G = atMax(A.w, o) ? m + 1 : clamp(m + 1, 1, N);
      if (A.w + base(o) > 0 && !atMax(A.w, o) && A.r.every(r => r >= N)) G = N;
      if (flat && !o.easy) { kind = 'stuck'; tag = 'Stuck: rest longer'; why = `4 workouts at ${say(A.w, o)} without one rep more. ${rest && rest < capR(o) ? `Rest ${mm(rest = Math.min(capR(o), q15(rest + 30)))} between sets and get` : 'Get'} ${G} on every set.` }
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
    const N2 = need(W, o, H), next = ['back', 'stuck', 'rest', 'bad'].includes(kind) || o.easy || atMax(W, o) ? '' : `${N2} on every set → ${say(inc(W, o), o)} next time`;
    return { w: Array(n).fill(W), r: Array(n).fill(G), kind, why, tag, next, rest };
  }

  /* the rest after the set he just did. good = his first set was fine, so a later low one is tiredness, not the weight */
  function nextRest(d, good, lo, rest, o) {
    if (!rest || d.r >= lo) return { rest, note: '' };
    const q = `${d.r} ${d.r === 1 ? 'rep' : 'reps'}`, hurry = d.z > 0 && d.z < rest * 0.65, far = d.r <= lo * 0.7 + EPS;
    if (hurry) return { rest, real: d.z, tired: d.r > lo * 0.4, note: `${q}, but you only rested ${mm(d.z)}. Take the full ${mm(rest)} now. Same weight.` };
    const t = Math.min(Math.max(capR(o), rest), q15(rest + (far ? 60 : 30)));
    if (t > rest) return { rest: t, tired: good && d.r > lo * 0.5, note: `${q}. ${good ? 'You\u2019re tired, the weight is fine.' : 'A bit short.'} Rest ${mm(t)} now, same weight.` };
    return { rest, note: '' };
  }
  /* during the workout. The plan stays the same for every set, so he gets his chance. Only when a set really fell apart
     (or was far too easy) the weight changes, for all the sets that are left.
     P = plan ({w:[],r:[],kind}), D = sets done ({w,r} or null), same order.
     o.skip[i] = set he skipped, o.own[i] = he typed a weight there himself: the PT doesn't talk about those */
  function live(P, D, o) {
    const n = P.w.length, W = P.w.slice(), G = P.r.slice(); let note = '', j = -1, rest = P.rest || o.rest || 0;
    for (let i = 0; i < n; i++) if (D[i] && D[i].r > 0 && D[i].w != null && !isNaN(D[i].w) && (o.add || D[i].w > 0) && !(!o.add && P.w[i] > 0 && D[i].w > P.w[i] * 2.5 + 5)) j = i;
    if (j < 0) return { w: W, r: G, note, rest };
    const d = D[j], e = cap(d.w, d.r, o) * 0.95, goal = P.r[j] || o.lo; let w = d.w, r = goal, say2 = '';
    const f = D.find(s => s && s.r > 0), nr = nextRest(d, f !== d && f.r >= Math.min(o.lo, goal) && same(f.w, d.w), Math.min(o.lo, goal), rest, o);
    const near = Math.min(goal, Math.max(o.lo, d.r)), aim = near < goal ? ` Aim for ${near}.` : '';
    if (nr.tired) { rest = nr.rest; r = near; say2 = 'rest' }
    else if (d.r <= Math.min(o.lo, goal) * 0.7 + EPS) {
      w = down(d.w, [e], o, Math.min(o.lo, goal) - 1);
      if (w < d.w - EPS) { r = Math.min(goal, o.hi); say2 = 'down' } else { r = Math.max(1, Math.min(goal, d.r)); say2 = 'floor'; rest = Math.max(rest, nr.rest) }
    } else if (nr.rest > rest || nr.real) { rest = nr.rest; r = near; say2 = 'rest' }
    else if (!o.light && P.kind !== 'back' && d.r >= o.hi + 4 && !atMax(d.w, o) && can(e, inc(d.w, o), o) >= o.lo - 0.5) {
      w = inc(d.w, o); while (!atMax(w, o) && inc(w, o) <= d.w * 1.25 && can(e, inc(w, o), o) >= o.lo + 1) w = inc(w, o); if (o.max != null) w = Math.min(w, Math.max(o.max, d.w)); r = clamp(Math.floor(can(e, w, o) + 0.3), o.lo, Math.max(goal, o.lo)); say2 = 'up';
    } else if (!same(d.w, +P.w[j] || 0) && P.w[j] !== '' && P.w[j] != null) r = clamp(Math.floor(can(e, w, o) + 0.3), Math.min(o.lo, goal), Math.max(o.hi, goal));   // he chose another weight: go on with his
    const open = []; for (let i = 0; i < n; i++) { if (D[i]) continue; W[i] = w; G[i] = r; if (i > j && !(o.skip && o.skip[i])) open.push(i) }
    if (say2 === 'rest' && open.length) { note = nr.note + aim; open.forEach(i => { if (!(o.own && o.own[i])) G[i] = r }) }
    else if (say2 && open.length && !(o.own && o.own[open[0]])) {
      const lab = open.length > 1 ? 'the next sets' : open[0] === n - 1 ? 'the last set' : 'the next set', q = `${d.r} ${d.r === 1 ? 'rep' : 'reps'}`;
      note = say2 === 'down' ? `${q} means ${say(d.w, o)} is too heavy today. ${say(w, o)} for ${lab}, aim for ${r}.` : say2 === 'up' ? `${q} was too easy. ${say(w, o)} for ${lab}, aim for ${r}.` : `${q}. Rest a bit longer and aim for ${r}.`;
      note = note.replace(/\. bodyweight/, '. Bodyweight');
    }
    return { w: W, r: G, note, rest };
  }
  /* "16 kg × 3 × 10" */
  function text(P, o) { const q = say(P.w[0], o), n = P.w.length; return q[0].toUpperCase() + q.slice(1) + (n > 1 ? ' × ' + n : ' × 1') + ' × ' + P.r[0] }
  /* no weight, only reps: one number for every set, a bit more than last time on average */
  function reps(last, o) { const L = (last || []).filter(s => s && s.r > 0); if (!L.length) return null; return Array(o.n || o.s).fill(Math.floor(mean(L.map(s => s.r)) + EPS) + 1) }
  /* the same for exercises without weight: how long to rest, and why */
  function restPlan(H, o) {
    const L = H.length ? H[H.length - 1] : null; if (!L || !o.rest) return { rest: o.rest || 0, why: '', tag: '' };
    const r = (L || []).filter(s => s && s.r > 0).map(s => s.r), now = Math.max(o.rest, L.rest || 0); if (!r.length) return { rest: now, why: '', tag: '' };
    const lo = Math.max(o.lo || 1, Math.ceil(r[0] * 0.75)); if (o.easy || !tiredR(r, Math.min(lo, r[0]))) return { rest: now, why: '', tag: '' };
    const q = (L || []).filter(s => s && s.r > 0); q.rest = L.rest; const x = restFix(q, r, { ...o, lo }); if (!x) return { rest: now, why: '', tag: '' };
    return { rest: x.rest, tag: x.real ? 'Take your full rest' : 'Rest longer', why: `Last time: ${r.join(', ')}. Good first set, then you got tired. ` + (x.real ? `You only rested about ${mm(q15(x.real))}. Take the full ${mm(x.rest)}.` : `Rest ${mm(x.rest)} instead of ${mm(x.from)}.`) };
  }
  return { plan, live, text, reps, say, restPlan, nextRest, mm };
})();
