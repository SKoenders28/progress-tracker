/* The PT's head. Shared by both apps: decides the kg and the reps of every set, before and during a workout.
   Each set is judged on its own: set 3 is never as strong as set 1, so it can get its own weight.
   o = {lo,hi,s (full sets), n (sets today), step, add (1 = weight on top of bodyweight), bw, max (heaviest he has), min (lightest, like an empty bar), rack (the weights that exist, for kettlebells), easy (no going up today), light, gap (days since last time)} */
window.Coach = (() => {
  const R = v => Math.round(v * 100) / 100, EPS = 1e-6;
  const base = o => o.add ? (+o.bw || 75) : 0;
  const cap = (w, r, o) => (w + base(o)) * (1 + r / 30);                 // how strong that set was
  const can = (e, w, o) => w + base(o) > 0 ? 30 * (e / (w + base(o)) - 1) : 0;   // reps that strength gives at another weight
  const floorW = o => o.add ? 0 : (o.min || o.step);
  // one weight up or down, from the weight he really used
  const inc = (w, o) => o.rack ? (o.rack.find(v => v > w + EPS) ?? w) : R(Math.floor(w / o.step + EPS) * o.step + o.step);
  const dec = (w, o) => o.rack ? ([...o.rack].reverse().find(v => v < w - EPS) ?? w) : R(Math.ceil(w / o.step - EPS) * o.step - o.step);
  const same = (a, b) => Math.abs(a - b) < EPS;
  // is the step to this weight a big one? (small dumbbells, kettlebells)
  const big = (w, o) => dec(w, o) + base(o) > 0 && dec(w, o) < w && (w - dec(w, o)) / (w + base(o)) > 0.1;
  const heavy = o => Math.min(o.lo - 1, Math.max(5, Math.ceil(o.lo * 0.7)));   // fewer reps are fine on that first heavy set
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fit = (e, w, o) => clamp(Math.floor(can(e, w, o) + 0.3), o.lo, o.hi);
  const low = (e, w, o) => w + base(o) <= 0 ? 1 : w <= floorW(o) + EPS ? clamp(Math.floor(can(e, w, o) + 0.3), 1, o.hi) : fit(e, w, o);
  const ok = (s, o) => s.r >= o.lo;
  /* the next weight down that he can really do for the minimum. Always at least one step */
  function down(w, e, o, aim = o.lo) {
    let v = w;
    for (let k = 1; k < 40; k++) { const t = dec(v, o); if (t < floorW(o) - EPS || same(t, v)) break; v = t; if (can(e, v, o) >= aim - 0.3) break; if (w > 0 && !o.add && t <= w * 0.7) break }
    return v;
  }
  /* reps he needs before the next weight is realistic. Big jump between dumbbells = a few more reps first */
  function need(w, o, been) {
    if (o.max != null && w >= o.max - EPS) return o.hi + 5;
    if (been && !big(inc(w, o), o)) return o.hi;
    const t = inc(w, o), b = big(t, o); return w + base(o) <= 0 ? o.hi : clamp(Math.ceil(can(cap(t, Math.max(1, b ? heavy(o) : o.lo - 1), o), w, o) - EPS), o.hi, o.hi + (b ? 8 : 3));
  }
  /* a huge drop: the set fell well under the minimum, or to about half of the first set */
  const fell = (r, r1, o) => r <= o.lo - 2 || r <= o.lo && r <= r1 * 0.65;
  const topOf = (L, o) => { const k = L.filter(s => ok(s, o)); return k.length ? Math.max(...k.map(s => s.w)) : null };
  const clean = L => (L || []).filter(s => s && s.r > 0 && s.w != null && !isNaN(s.w));
  const say = (w, o) => w > 0 ? (o.add ? '+' : '') + R(w) + ' kg' : o.add ? 'bodyweight' : R(w) + ' kg';

  /* H = past workouts, oldest first, each one a list of {w,r} in the order he did them */
  function plan(H, o) {
    H = H.map(clean).filter(L => L.length);
    // one odd set (160 typed for 16, or 0 kg between real sets) is a typo
    H = H.map(L => { if (!o.add && L.some(s => s.w > 0)) L = L.filter(s => s.w > 0); const q = L.map(s => s.w).sort((a, b) => a - b), md = q[Math.floor((q.length - 1) / 2)]; return o.add || L.length < 2 ? L : L.filter(s => s.w <= md * 2.5 + 5) });
    if (!H.length) return null;
    const last = H[H.length - 1], prev = H[H.length - 2], n = o.n || o.s, m = last.length, txt = last.map(s => s.r).join(', ');
    const W = [], G = []; let kind = 'push', why = '', tag = '';
    let top = topOf(last, o), hold = false, cut = false;
    const f0 = last[0];
    if (f0.r < o.lo && (top == null || f0.w > top + EPS)) {
      // the first set fell short. Judge it on its own, not on the lighter sets after it
      const pt = prev && topOf(prev, o), p1 = prev && prev.find(s => same(s.w, f0.w)), bg = big(f0.w, o), soft = bg ? heavy(o) : o.lo - 1;
      const keep = f0.r >= Math.max(1, soft) && (!prev || pt == null || pt <= f0.w + EPS) && (bg || !p1 || p1.r >= o.lo || f0.r > p1.r);
      if (keep) { top = f0.w; hold = true }
      else if (top != null) { const t = pt != null && pt >= f0.w - EPS ? dec(f0.w, o) : down(f0.w, cap(f0.w, f0.r, o), o); if (t > top + EPS) { top = t; cut = true } }
    }
    const at = i => last[Math.min(i, m - 1)], E = i => cap(at(i).w, at(i).r, o) * (i < m ? 1 : Math.pow(0.97, i - m + 1));
    const been = w => H.slice(0, -1).some(L => L.some(s => s.w >= inc(w, o) - EPS && s.w > w + EPS && ok(s, o)));
    // did he already do this weight lately? Then expect about the same again
    const did = w => { for (const L of H.slice(-6, -1).reverse()) { const q = L.filter(s => same(s.w, w)); if (q.length > 1) return Math.min(...q.map(s => s.r)) - 1 } return 0 };
    if (top == null) {
      const b = last.reduce((a, s) => cap(s.w, s.r, o) > cap(a.w, a.r, o) ? s : a), w0 = down(b.w, cap(b.w, b.r, o), o);
      for (let i = 0; i < n; i++) { let w = w0; if (can(E(i), w, o) < o.lo - 1.3) w = down(w0, E(i), o); W.push(w); G.push(Math.max(low(E(i), w, o), Math.min(o.hi, w < b.w ? did(w) : 0))) }
      if (w0 < b.w - EPS) { kind = 'down'; why = `${say(b.w, o)} was too heavy last time (${txt}). Get your reps back first, then go up again.`; tag = 'Lighter today, build back up' }
      else why = `Same weight. Get at least ${o.lo} reps, one more at a time.`;
    } else {
      const A = cut ? [{ w: top, r: 0 }] : last.filter(s => same(s.w, top)), N = need(top, o, been(top));
      const whole = m >= Math.max(1, o.s - 1) && (m >= 2 || o.s === 1);
      const solo = big(inc(top, o), o) && A[0].r >= N;   // the next weight is a big jump: the first set goes up alone
      const up = !o.easy && !hold && !cut && !(f0.w > top + EPS) && whole && (A.every(s => s.r >= N) || solo) && !(o.max != null && top >= o.max - EPS) && inc(top, o) > top;
      let k = 1, T = up ? inc(top, o) : top; if (up && A.every(s => s.r >= o.hi + 2)) { const q = Math.min(...A.map(s => cap(s.w, s.r, o))); for (let t = inc(T, o); t > T && (k < 2 || t - top <= (top + base(o)) * 0.15) && can(q, t, o) >= o.lo + (k > 1 ? 2 : 0); t = inc(T, o)) { T = t; k++ } }
      if (o.max != null) T = Math.min(T, Math.max(o.max, top));
      const aim = (inc(top, o) - top) / (top + base(o) || 1) <= 0.05 && o.hi - o.lo >= 2 ? o.lo + 1 : o.lo, first = cut ? 0 : last.findIndex(s => same(s.w, top));
      const best = (i, r) => Math.max(r, ...H.slice(-3, -1).map(L => { const z = i === first ? L.find(q => same(q.w, top)) : L[i]; return z && same(z.w, top) ? z.r : 0 }));
      const more = (r, b, N) => Math.max(r, Math.min(b + 1, Math.max(N, r + 1 > N ? r : N)));
      for (let i = 0; i < n; i++) {
        const s = at(i), e = E(i); let w, r;
        if (cut && i === 0) { w = top; r = fit(Math.max(e, cap(top, o.lo, o)), top, o) }
        else if (i <= first && s.w <= top + EPS) { const r1 = last[first].r, c1 = cap(top, r1, o); w = T; r = up ? (c1 > 0 && can(c1, T, o) < o.lo - 1 ? Math.max(heavy(o), Math.floor(can(c1, T, o))) : fit(c1, T, o)) : hold && r1 < o.lo ? r1 + 1 : Math.max(o.lo, more(r1, best(i, r1), N)) }
        else if (s.w >= top - EPS) {
          if (s.w > top + EPS) { w = T; r = fit(e, T, o) }
          else if (up && (e <= 0 || can(e, T, o) >= o.lo - 1.3)) { w = T; r = fit(e, T, o) }
          else if (up) { w = top; r = s.r + 1 }
          else if (i >= m) { w = top; r = low(e, w, o); if (can(e, w, o) < o.lo - 1.3) { w = down(top, e, o); r = low(e, w, o) } }
          else if (!fell(s.r, last[first].r, o)) { w = top; r = more(s.r, best(i, s.r), N) }
          else { w = down(top, e, o, aim); r = low(e, w, o) }
        } else {
          const nb = need(s.w, o, false);
          if (i < m && s.r >= nb && !o.easy && can(e, inc(s.w, o), o) >= o.lo - 1.3) { w = Math.min(inc(s.w, o), T); r = fit(e, w, o) }
          else if (s.r >= o.lo - 1) { w = s.w; r = s.r + 1; if (i >= m) r = low(e, w, o) }
          else { w = down(s.w, e, o); r = low(e, w, o) }
        }
        W.push(w); G.push(r);
      }
      // stuck: same top weight 3 times and not one rep more
      const L3 = H.slice(-3), stuck = !o.easy && !up && !hold && !cut && L3.length === 3 && L3.every(L => { const t = topOf(L, o); return t != null && same(t, top) }) && (() => {
        const q = Math.min(...L3.map(L => L.length)), sum = L => L.slice(0, q).reduce((a, s) => a + cap(s.w, s.r, o), 0), fr = L => L.find(s => same(s.w, top)).r;
        return sum(L3[2]) <= sum(L3[0]) + EPS && sum(L3[2]) <= sum(L3[1]) + EPS && sum(L3[1]) <= sum(L3[0]) + EPS && fr(L3[2]) <= fr(L3[0]) })();
      const rose = W.some((w, i) => i < m && i > first && last[i].w < top - EPS && w > last[i].w + EPS);
      const back = W.some(w => w < T - EPS), dropped = last.some((s, i) => i < n && same(s.w, top) && W[i] < top - EPS);
      if (stuck && !o.rack && o.step / (top + base(o) || 1) <= 0.09 && top - o.step >= floorW(o) - EPS) {
        const t = R(Math.max(floorW(o), top - Math.max(1, Math.round((top + base(o)) * 0.05 / o.step)) * o.step));
        for (let i = 0; i < n; i++) { W[i] = Math.min(W[i], t); G[i] = low(E(i), W[i], o) }
        kind = 'reset'; tag = 'Stuck 3 times: step back, then past it'; why = `3 workouts at ${say(top, o)} without one rep more. Go lighter today and get all your reps, then you go past ${say(top, o)}.`;
      } else if (up) { kind = 'up'; tag = k > 1 ? 'Too easy: a bigger step up' : 'Level up: more weight'; why = `You did ${txt} last time. That earned ${say(T, o)}${W.some(w => w < T - EPS) ? ' on your first set' : ''}. Fewer reps today is normal.` }
      else if (stuck) { kind = 'stuck'; tag = 'Stuck 3 times: rest longer'; why = `3 workouts at ${say(top, o)} without one rep more, and the next weight down is a big step. Rest 30–60 s longer between sets and get that one extra rep.` }
      else if (cut) { kind = 'down'; tag = 'A bit lighter today'; why = `Your first set at ${say(f0.w, o)} was too heavy last time (${f0.r} ${f0.r === 1 ? 'rep' : 'reps'}). One step back, then up again.` }
      else if (hold) { kind = 'hold'; why = `${f0.r} reps at ${say(top, o)} on your first set last time, a bit under ${o.lo}. That's normal when the weight is heavy for you, so give it one more go.` + (back ? ' The last sets are lighter, so they still count.' : '') }
      else if (dropped) { kind = 'split'; tag = 'Lighter for the last sets'; why = `${Math.min(...A.map(s => s.r)) <= A[0].r * 0.7 ? `Your reps dropped a lot last time (${txt})` : `Your last sets fell under ${o.lo} last time (${txt})`}. So you start heavy, then go lighter and get good reps on every set.` }
      else if (rose) { kind = 'split'; tag = 'More weight on the last sets'; why = `Your lighter sets went well (${txt}), so they get heavier today.` }
      else if (back && m < n && !last.some(s => s.w < top - EPS)) { why = `Last time: ${txt}. Start heavy, then a bit lighter for the extra sets.` }
      else if (back) { kind = 'split'; tag = ''; why = `Last time: ${txt}. Start heavy, then lighter, so every set has good reps. One more rep than last time where you can.` }
      else { why = `Last time: ${txt}. Same weight, one more rep per set.${N < 90 && !(o.max != null && top >= o.max - EPS) && inc(top, o) > top ? ` ${big(inc(top, o), o) ? `${N} on your first set and that one goes` : `${N} on every set and you go`} up to ${say(inc(top, o), o)}.${N > o.hi ? ' It takes a few more reps than usual, because the next weight is a big jump.' : ''}` : ' This is the heaviest you have here, so go slower and add reps.'}` }
    }
    // after 3 weeks or more off: about 10–15% lighter. If the next weight down is too big a step, keep the kg and do fewer reps
    if (o.gap >= 21) {
      const f = o.gap >= 35 ? 0.85 : 0.9; let lighter = false;
      for (let i = 0; i < n; i++) {
        const w0 = W[i], t = (w0 + base(o)) * f - base(o); let w = w0; while (w > t + EPS && dec(w, o) < w && dec(w, o) >= floorW(o) - EPS) w = dec(w, o);
        if (w < w0 && (w + base(o)) >= (w0 + base(o)) * 0.8) { W[i] = w; G[i] = Math.min(G[i], o.hi); lighter = true } else G[i] = Math.max(1, Math.round(G[i] * 0.75));
      }
      kind = 'back'; tag = 'Back after a break: easier'; why = `${o.gapTxt || `You didn't do this for ${Math.floor(o.gap / 7)} weeks`}, so start ${lighter ? 'lighter' : 'with fewer reps'}. It comes back fast.`;
    }
    for (let i = 0; i < n; i++) {
      if (o.max != null && W[i] > o.max) { W[i] = o.max; G[i] = low(E(i), W[i], o) }
      if (o.rack && !o.rack.some(v => same(v, W[i]))) { W[i] = [...o.rack].reverse().find(v => v <= W[i]) ?? W[i]; G[i] = low(E(i), W[i], o) }
      if (W[i] + base(o) <= 0) G[i] = at(i).r + 1;
      if (i && W[i] > W[i - 1] + EPS) { W[i] = W[i - 1]; G[i] = low(E(i), W[i], o) }
      if (i && same(W[i], W[i - 1])) G[i] = Math.min(G[i], G[i - 1]);
    }
    const flat = W.every(w => same(w, W[0])), N2 = top != null && flat && kind !== 'back' && kind !== 'reset' && !(o.max != null && W[0] >= o.max - EPS) && inc(W[0], o) > W[0] ? need(W[0], o, been(W[0])) : 0;
    return { w: W, r: G, kind, why, tag, next: N2 ? `${N2} on ${big(inc(W[0], o), o) ? 'your first set' : 'every set'} → ${say(inc(W[0], o), o)} next time` : '' };
  }

  /* during the workout: looks at the set he just did and sets the kg and reps of the ones left.
     P = plan ({w:[],r:[],kind}), D = sets done ({w,r} or null), same order.
     o.skip[i] = set he skipped, o.own[i] = he typed a weight there himself: the PT doesn't talk about those */
  function live(P, D, o) {
    const n = P.w.length, W = P.w.slice(), G = P.r.slice(); let note = '', j = -1;
    for (let i = 0; i < n; i++) if (D[i] && D[i].r > 0 && !isNaN(D[i].w) && D[i].w != null && !(!o.add && P.w[i] > 0 && (D[i].w > P.w[i] * 2.5 + 5 || D[i].w <= 0))) j = i;
    if (j < 0) return { w: W, r: G, note };
    const d = D[j], e0 = cap(d.w, d.r, o), pw = P.w[j], shift = isNaN(pw) || pw === '' || pw == null ? null : R(d.w - pw); let from = null;
    let lastW = null, left = 0;
    const up = !o.light && P.kind !== 'back' && d.r >= o.hi + 2 && inc(d.w, o) > d.w && can(e0 * 0.95, inc(d.w, o), o) >= o.lo - 1 && !(o.max != null && d.w >= o.max - EPS);
    const bad = d.r < Math.min(o.lo, P.r[j] || o.lo), far = bad && !(d.r >= P.r[j] && P.w.slice(j + 1).every(w => w < P.w[j] - EPS));
    for (let i = 0; i < n; i++) {
      if (D[i]) continue;
      const e1 = e0 * 0.95, e = e0 * Math.pow(0.95, Math.max(1, i - j));
      let w = shift == null ? d.w : Math.max(Math.min(floorW(o), d.w), R(P.w[i] + shift)), r; if (o.rack && !o.rack.includes(w) && !same(w, d.w)) w = [...o.rack].reverse().find(v => v <= w) ?? d.w;
      if (d.w <= 0 && !o.add) continue;
      if (!same(w, d.w) && shift && !o.rack) w = Math.max(Math.min(floorW(o), d.w), R(Math.floor(w / o.step + EPS) * o.step));
      if (far) { w = lastW == null ? Math.min(w, down(d.w, e1, o, o.lo - 0.5)) : Math.min(w, lastW); r = low(e, w, o); if (same(w, d.w)) r = Math.max(r, d.r - Math.max(1, i - j), 1) }
      else if (up && w >= d.w - EPS) { w = inc(d.w, o); while (inc(w, o) > w && inc(w, o) <= d.w * 1.15 && can(e1, inc(w, o), o) >= o.lo + 1 && !(o.max != null && inc(w, o) > o.max)) w = inc(w, o); r = fit(e, w, o) }
      else if (shift === 0) r = !same(w, d.w) ? P.r[i] : d.r < P.r[j] ? Math.max(1, Math.min(P.r[i], d.r)) : o.light ? P.r[i] : Math.max(P.r[i], Math.floor(can(e, w, o)));
      else { if (w > d.w + EPS && can(e1, w, o) < o.lo - 1.3) w = Math.min(w, down(w, e1, o)); r = low(e, w, o) }
      W[i] = w; G[i] = r; lastW = w; if (i > j && !(o.skip && o.skip[i]) && !(o.own && o.own[i])) { if (from == null) from = i; left++ }
    }
    const open = Array.from({ length: n }, (_, i) => i).filter(i => i > j && !D[i] && !(o.skip && o.skip[i]));
    if (from != null && from === open[0]) {
      const w = W[from], lab = left > 1 ? 'next sets' : from === n - 1 ? 'last set' : 'next set';
      if (far && w < d.w - EPS) note = `${d.r} ${d.r === 1 ? 'rep is' : 'reps is'} under ${o.lo}, so ${say(w, o)} for the ${lab}. Aim for ${G[from]}.`;
      else if (far) note = `${d.r} reps. Rest a bit longer and aim for ${G[from]}.`;
      else if (w > d.w + EPS) note = `${d.r} reps was too easy. ${say(w, o)} for the ${lab}, aim for ${G[from]}.`;
    }
    return { w: W, r: G, note };
  }
  /* "16 kg × 11, then 14 kg × 12, 10" */
  function text(P, o) {
    const B = []; P.w.forEach((w, i) => { const b = B[B.length - 1]; if (b && same(b.w, w)) b.r.push(P.r[i]); else B.push({ w, r: [P.r[i]] }) });
    const cap1 = s => s[0].toUpperCase() + s.slice(1);
    return B.map((b, i) => { const q = say(b.w, o), eq = b.r.every(x => x === b.r[0]); return (i ? q : cap1(q)) + ' × ' + (eq && b.r.length > 1 ? b.r.length + ' × ' + b.r[0] : b.r.join(', ')) }).join(', then ');
  }
  /* no weight, only reps: one more per set than last time, set by set */
  function reps(last, o) { const L = (last || []).filter(s => s && s.r > 0); if (!L.length) return null; return Array.from({ length: o.n || o.s }, (_, i) => { const r = L[Math.min(i, L.length - 1)].r; return i < L.length ? r + 1 : r }) }
  return { plan, live, text, reps, say };
})();
