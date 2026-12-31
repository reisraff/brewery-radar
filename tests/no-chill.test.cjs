const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The calculator remains embedded in index.html; run exactly its pure model.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const model = html.match(/\/\/ BEGIN NO-CHILL MODEL[^\n]*\n([\s\S]*?)\/\/ END NO-CHILL MODEL/);
assert.ok(model, 'No-Chill model block exists');
const nc = vm.runInNewContext(model[1] + '\nNoChill;');
const approximately = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const base = {
  preVolume: 40, preGravity: 1.044, postVolume: 35, boilDuration: 60,
  curve: nc.newtonCurve(100, 25, 60, 720),
  hops: [{grams: 30, alpha: 12, stage: 'boil', time: 60}]
};
const tinseth = (sg, minutes, grams, alpha, vol) =>
  1.65 * Math.pow(0.000125, sg - 1) * (1 - Math.exp(-0.04 * minutes)) /
  4.15 * grams * alpha / 100 * 1000 / vol;

test('pre-boil volume/SG predict post-boil OG using conserved gravity points', () => {
  approximately(nc.calculate(base).postGravity, 1 + 0.044 * 40 / 35);
  approximately(nc.averageBoilGravity(40, 1.044, 35, 60, 0), 1 + 0.044 * 40 / 35);
  const earlier = nc.averageBoilGravity(40, 1.044, 35, 60, 60);
  const later = nc.averageBoilGravity(40, 1.044, 35, 60, 10);
  assert.ok(earlier < later);
  assert.ok(earlier > 1.044);
});

test('instant cooling reduces to conventional Tinseth with no evaporation', () => {
  const result = nc.calculate({...base, preVolume: 35, preGravity: 1.05,
    curve: nc.newtonCurve(100, 25, 60, 0)});
  approximately(result.base, tinseth(1.05, 60, 30, 12, 35));
  approximately(result.extra, 0);
  approximately(result.total, result.base);
});

test('constant 100 C profile extends Tinseth by exact equivalent minutes', () => {
  const curve = nc.measuredCurve([[0, 100], [30, 100]]);
  approximately(nc.equivalentMinutes(curve), 30);
  const result = nc.calculate({...base, preVolume: 35, preGravity: 1.05, curve});
  approximately(result.total, tinseth(1.05, 90, 30, 12, 35));
});

test('Newton temperature falls halfway to ambient after one half-life', () => {
  approximately(base.curve.temperatureAt(60), 62.5);
  assert.ok(nc.relativeRate(80) > nc.relativeRate(70));
  assert.ok(nc.relativeRate(70) > nc.relativeRate(60));
  assert.ok(nc.relativeRate(80) < 1);
  approximately(nc.relativeRate(100), 1);
});

test('slower cooling adds more IBU; base IBU does not change', () => {
  const slow = nc.calculate(base);
  const fast = nc.calculate({...base, curve: nc.newtonCurve(100, 25, 10, 720)});
  assert.ok(slow.extra > fast.extra);
  approximately(slow.base, fast.base);
  approximately(slow.total, slow.base + slow.extra);
});

test('measured curves interpolate exactly between measurements', () => {
  const c = nc.measuredCurve([[0, 100], [10, 80], [30, 40]]);
  approximately(c.temperatureAt(5), 90);
  approximately(c.temperatureAt(20), 60);
  approximately(c.temperatureAt(30), 40);
  assert.throws(() => c.temperatureAt(31), /Outside measured curve/);
  const e = nc.equivalentMinutes(c);
  assert.ok(e > 0 && e < 30);
  approximately(e, nc.equivalentMinutes(c, 0, 10) + nc.equivalentMinutes(c, 10, 30));
});

test('addition timing and late whirlpool additions are computed separately', () => {
  const result = nc.calculate({...base, hops: [
    {grams: 30, alpha: 12, stage: 'boil', time: 60},
    {grams: 30, alpha: 12, stage: 'boil', time: 10},
    {grams: 30, alpha: 12, stage: 'cooling', time: 0},
    {grams: 30, alpha: 12, stage: 'cooling', time: 30},
    {grams: 30, alpha: 12, stage: 'cooling', time: 720}
  ]});
  const [early, late, wp, delayed, end] = result.additions;
  assert.ok(early.base > late.base);
  assert.ok(late.extra > early.extra);
  assert.equal(wp.base, 0);
  assert.ok(wp.extra > delayed.extra);
  assert.equal(end.total, 0);
  approximately(result.total, result.additions.reduce((sum, hop) => sum + hop.total, 0));
});

test('target scales weights proportionally and reaches requested model IBU', () => {
  const result = nc.calculate(base);
  const ratio = nc.targetScale(result, 25);
  const adjusted = nc.calculate({...base, hops: base.hops.map(hop =>
    ({...hop, grams: hop.grams * ratio}))});
  approximately(adjusted.total, 25);
  assert.equal(nc.targetScale(result, 0), 0);
  assert.equal(nc.targetScale({total: 0}, 25), null);
  assert.equal(nc.targetScale(result, -5), null);
});

test('invalid recipe, curve and stage timing are rejected', () => {
  assert.throws(() => nc.calculate({...base, postVolume: 41}), /nc_invalid_recipe/);
  assert.throws(() => nc.calculate({...base, preGravity: NaN}), /nc_invalid_recipe/);
  assert.throws(() => nc.newtonCurve(100, 25, 0, 60), /nc_invalid_cooling/);
  assert.throws(() => nc.measuredCurve([[0, 100], [0, 90]]), /nc_invalid_points/);
  assert.throws(() => nc.measuredCurve([[5, 100], [10, 90]]), /nc_invalid_points/);
  assert.throws(() => nc.measuredCurve([[0, 101], [10, 90]]), /nc_invalid_points/);
  assert.throws(() => nc.calculate({...base, hops: [{grams: 20, alpha: 10, stage: 'boil', time: 61}]}), /nc_invalid_hops/);
  assert.throws(() => nc.calculate({...base, hops: [{grams: 20, alpha: 10, stage: 'cooling', time: 721}]}), /nc_invalid_hops/);
});

test('zero alpha or weight produces zero bitterness', () => {
  const result = nc.calculate({...base, hops: [
    {grams: 0, alpha: 10, stage: 'boil', time: 60},
    {grams: 10, alpha: 0, stage: 'cooling', time: 0}
  ]});
  assert.equal(result.total, 0);
});

test('all No-Chill translation keys exist in PT, EN and ES', () => {
  const translations = vm.runInNewContext(html.match(/const TRANSLATIONS = \{[\s\S]*?\n\};/)[0] + '\nTRANSLATIONS;');
  const keys = [...new Set([...html.matchAll(/data-i18n="(nc_[a-z_]+)"/g)].map(m => m[1]))];
  for (const key of Object.keys(translations.pt).filter(k => k.startsWith('nc_'))) keys.push(key);
  for (const lang of ['pt', 'en', 'es']) {
    for (const key of keys) assert.ok(translations[lang][key], `${lang}: ${key}`);
  }
});

test('timing compensation matches the quick-chill IBU of each boil addition', () => {
  const hops = [60, 30, 20, 15, 10, 5, 0].map((time, i) =>
    ({name: 'Hop ' + i, grams: 20 + i, alpha: 10 + i, stage: 'boil', time}));
  const input = {...base, hops};
  const result = nc.calculate(input);
  const adjusted = nc.timingCompensation(input, result);
  approximately(adjusted.total, result.base, 1e-7);
  approximately(adjusted.reference, result.base);
  adjusted.recommendations.forEach((hop, i) => {
    approximately(hop.total, result.additions[i].base, 1e-7);
    assert.equal(hop.grams, hops[i].grams);
    assert.equal(hop.alpha, hops[i].alpha);
    assert.equal(hop.name, hops[i].name);
    assert.ok(hop.delay >= 0);
  });
  assert.equal(adjusted.recommendations[0].stage, 'boil');
  approximately(adjusted.recommendations[0].time, 46.5, 0.1);
  assert.equal(adjusted.recommendations[4].stage, 'cooling');
  approximately(adjusted.recommendations[4].time, 7.1, 0.1);
  assert.equal(adjusted.recommendations[6].time, input.curve.duration);
  assert.equal(hops[0].time, 60); // preview does not modify recipe
});

test('slower cooling needs a larger delay than faster cooling', () => {
  const slow = nc.timingCompensation(base).recommendations[0];
  const fast = nc.timingCompensation({...base, curve: nc.newtonCurve(100, 25, 10, 720)}).recommendations[0];
  assert.ok(slow.delay > fast.delay);
  assert.ok(fast.delay > 0);
});

test('measured cooling curves support timing optimization, including hot whirlpool', () => {
  const input = {...base, curve: nc.measuredCurve([[0, 100], [20, 100], [40, 85], [120, 25]]),
    hops: [60, 30, 10, 1].map(time => ({grams: 30, alpha: 12, stage: 'boil', time}))};
  const result = nc.calculate(input);
  const adjusted = nc.timingCompensation(input);
  approximately(adjusted.total, result.base, 1e-7);
  adjusted.recommendations.forEach((hop, i) => approximately(hop.total, result.additions[i].base, 1e-7));
});

test('constant gravity and constant temperature reduce to the exact equivalent time shift', () => {
  const input = {...base, preVolume: 35, curve: nc.measuredCurve([[0, 100], [20, 100]]),
    hops: [60, 20, 10].map(time => ({grams: 30, alpha: 12, stage: 'boil', time}))};
  const adjusted = nc.timingCompensation(input);
  approximately(adjusted.total, adjusted.reference, 1e-7);
  assert.equal(adjusted.recommendations[0].stage, 'boil');
  approximately(adjusted.recommendations[0].time, 40);
  approximately(adjusted.recommendations[1].time, 0);
  assert.equal(adjusted.recommendations[2].stage, 'cooling');
  approximately(adjusted.recommendations[2].time, 10);
});

test('existing cooling additions remain unchanged and their extra IBU remains visible', () => {
  const input = {...base, hops: [...base.hops, {grams: 15, alpha: 7, stage: 'cooling', time: 20}]};
  const result = nc.calculate(input);
  const adjusted = nc.timingCompensation(input, result);
  assert.equal(adjusted.recommendations[1].stage, 'cooling');
  assert.equal(adjusted.recommendations[1].time, 20);
  assert.equal(adjusted.recommendations[1].grams, 15);
  approximately(adjusted.unchangedCoolingIbu, result.additions[1].total);
  approximately(adjusted.total, result.base + adjusted.unchangedCoolingIbu, 1e-7);
});

test('instant cooling and zero-weight or zero-alpha hops need no timing shift', () => {
  const instant = {...base, curve: nc.newtonCurve(100, 25, 60, 0)};
  const adjusted = nc.timingCompensation(instant);
  assert.equal(adjusted.recommendations[0].time, 60);
  approximately(adjusted.total, adjusted.reference);
  const zero = nc.timingCompensation({...base, hops: [
    {grams: 0, alpha: 12, stage: 'boil', time: 60},
    {grams: 30, alpha: 0, stage: 'boil', time: 10}
  ]});
  assert.equal(zero.total, 0);
  assert.equal(zero.recommendations[0].delay, 0);
  assert.equal(zero.recommendations[1].delay, 0);
});
