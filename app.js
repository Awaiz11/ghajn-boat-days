/* Page behaviour: trips, winds, booking, island log. The 3D scene lives in scene.js and reads window.boat. */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
window.boat = { port: '#e39a12', hull: '#1268c4', name: 'Stella', changed: 1, cheer: 0 };

/* ---------- trips ---------- */
const trips = [
  { id: 'full', c: 'o', alt: 'The boat sailing past Comino, with the old watchtower on the cliff', n: 'The full circle', a: 6.5, b: 22, p: 165, t: 'All the way round, with every stop on this page. You’re on board for sunrise and for the city lights.', l: ['Blue Grotto, Comino and Valletta', 'Breakfast, lunch and supper', 'Masks, fins and a long swim'] },
  { id: 'grotto', c: 'b', alt: 'The boat heading for the great limestone arch of the Blue Grotto', n: 'The grotto morning', a: 7, b: 11, p: 55, t: 'South along the cliffs to the Blue Grotto and back in time for lunch in the village. The best one for small children.', l: ['Blue Grotto and the south cliffs', 'Coffee and warm pastizzi', 'One swim stop'] },
  { id: 'gold', c: 'g', alt: 'The boat at sunset in front of the dome and spire of Valletta', n: 'The golden hour', a: 18, b: 22, p: 75, t: 'Up the east coast to Valletta as the sun drops. On summer feast nights there are fireworks over the water.', l: ['Valletta at sunset', 'Wine, cheese and olives', 'Blankets for the ride home'] }
];
const hh = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.round(h % 1 * 60)).padStart(2, '0');
const pct = h => (h - 6) / 16 * 100;
$('#list').innerHTML = trips.map((t, i) => `<details class="st ${t.c}" name="trip"${i ? '' : ' open'}>
<summary><h3>${t.n}</h3><div class="hours"><span style="${t.a > 14 ? 'right:0' : 'left:' + pct(t.a) + '%'}">${hh(t.a)} to ${hh(t.b)}</span><i style="left:${pct(t.a)}%;width:${pct(t.b) - pct(t.a)}%"></i></div><div class="price">€${t.p}<small>a seat</small></div><span class="x"></span></summary>
<div class="in"><img src="img/${t.id}.jpg" width="1400" height="788" loading="lazy" alt="${t.alt}"><div><p>${t.t}</p><ul>${t.l.map(x => `<li>${x}</li>`).join('')}</ul><a class="btn" href="#book" data-trip="${t.id}">Book this one</a></div></div></details>`).join('');
$('#trip').innerHTML = trips.map(t => `<option value="${t.id}">${t.n}, ${hh(t.a)} to ${hh(t.b)}</option>`).join('');

/* ---------- winds ---------- */
const winds = [
  ['Majjistral, from the north-west', 'The wind we get most. The west cliffs turn rough, so we keep to the south and east, where the island shelters us, and leave Comino for a quieter day.', -45],
  ['Grigal, from the north-east', 'It blows straight into the harbours on the Valletta side. We stay south, swim at the Blue Grotto and watch the sunset from under the cliffs.', 45],
  ['Xlokk, from the south-east', 'Warm, damp and aimed at our own front door: Marsaxlokk is named after it. We meet you on the north coast and go to Comino from there.', 135],
  ['Lbiċ, from the south-west', 'Swell runs into the grotto and the caves close. The east side stays flat, so we go up to Valletta and take our time.', 225]
];
const wind = i => { $('#wn').textContent = winds[i][0]; $('#wt').textContent = winds[i][1]; $('#needle').style.transform = `rotate(${winds[i][2]}deg)`; $$('.rose button').forEach((b, j) => b.setAttribute('aria-pressed', i === j)); };
$('#ticks').innerHTML = Array.from({ length: 32 }, (_, i) => `<path d="M200 ${i % 8 ? 58 : 54}V${i % 4 ? 64 : 72}" transform="rotate(${i * 11.25} 200 200)"/>`).join('');
$$('.rose button').forEach(b => b.onclick = () => wind(+b.dataset.w)); wind(0);

/* ---------- paint kit, remembered in this browser ---------- */
const kit = $('#kit'), nameIn = $('#boatname');
try { const s = JSON.parse(localStorage.getItem('ghajn') || 'null'); if (s) { for (const k of ['port', 'hull']) { const r = $$(`[name=${k}]`).find(e => e.value === s[k]); if (r) r.checked = true; } if (typeof s.name === 'string') nameIn.value = s.name.slice(0, 12); } } catch {}
const paint = () => { boat.port = kit.port.value; boat.hull = kit.hull.value; boat.name = nameIn.value.trim(); boat.changed++; try { localStorage.setItem('ghajn', JSON.stringify({ port: boat.port, hull: boat.hull, name: boat.name })); } catch {} };
kit.addEventListener('input', paint); kit.addEventListener('submit', e => e.preventDefault()); paint();

/* ---------- booking ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const now = new Date(), tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
const sat = new Date(now.getFullYear() + (now.getMonth() > 5 ? 1 : 0), 5, 12); while (sat.getDay() !== 6) sat.setDate(sat.getDate() + 1);
$('#date').min = iso(tom); $('#date').value = iso(sat < tom ? tom : sat);
const seats = $('#seats'), trip = () => trips.find(t => t.id === $('#trip').value);
const nSeats = () => Math.min(8, Math.max(1, Math.round(+seats.value) || 1));
const sum = () => { $('#total').textContent = '€' + trip().p * nSeats(); };
$$('.step button').forEach(b => b.onclick = () => { seats.value = Math.min(8, Math.max(1, nSeats() + +b.dataset.d)); seats.dispatchEvent(new Event('input', { bubbles: true })); });
seats.onchange = () => { seats.value = nSeats(); sum(); };
$('#form').addEventListener('input', sum); sum();
$$('[data-trip]').forEach(a => a.addEventListener('click', () => { $('#trip').value = a.dataset.trip; sum(); }));
$('#form').onsubmit = e => {
  e.preventDefault(); const bad = (id, m) => { $('#err').textContent = m; $('#err').hidden = false; $(id).focus(); };
  if (!$('#date').value || $('#date').value < $('#date').min) return bad('#date', 'Pick a day from tomorrow onwards.');
  if (!$('#who').value.trim()) return bad('#who', 'Add your name so the crew knows who to look for.');
  if (!$('#mail').value || !$('#mail').checkValidity()) return bad('#mail', 'Check the email address. It should look like name@example.com.');
  $('#err').hidden = true; const t = trip(), n = nSeats(), d = new Date($('#date').value + 'T12:00');
  $('#dh').textContent = `${boat.name || 'Your boat'} is ready for you`;
  $('#dt').textContent = `${n} ${n > 1 ? 'seats' : 'seat'} on ${t.n.toLowerCase()}, ${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Be at the Marsaxlokk waterfront by ${hh(t.a - .25)}. In a real site, this is where the confirmation email would go out.`;
  $('#form').hidden = true; $('#done').hidden = false; $('#done').focus({ preventScroll: true }); boat.cheer = 1;
};
$('#again').onclick = () => { $('#done').hidden = true; $('#form').hidden = false; $('#trip').focus(); };

/* ---------- the eye menu ---------- */
const eye = $('#eye'), sheet = $('#sheet'), rest = [$('main'), $('.top'), $('footer')]; let opener = null;
const menu = on => {
  document.documentElement.classList.toggle('open', on); sheet.inert = !on; rest.forEach(e => e.inert = on);
  eye.setAttribute('aria-expanded', on); eye.setAttribute('aria-label', on ? 'Close menu' : 'Menu'); $('#eyeword').textContent = on ? 'Close' : 'Menu';
  if (on) { if (!$('#pics').children.length) $('#pics').innerHTML = [...new Set($$('[data-pic]').map(l => l.dataset.pic))].map((p, i) => `<img src="img/${p}.jpg" data-p="${p}" alt="" class="${i ? '' : 'on'}">`).join(''); sheet.querySelector('a').focus({ preventScroll: true }); }
};
$$('[data-menu]').forEach(b => b.onclick = () => { const on = sheet.inert; if (on) opener = b; menu(on); if (!on) opener?.focus({ preventScroll: true }); });
$$('#sheet a').forEach(l => { l.addEventListener('click', () => menu(false)); for (const e of ['pointerenter', 'focus']) l.addEventListener(e, () => $$('#pics img').forEach(p => p.classList.toggle('on', p.dataset.p === l.dataset.pic))); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.inert) { menu(false); opener?.focus({ preventScroll: true }); } });
const wink = () => { eye.classList.add('wink'); setTimeout(() => eye.classList.remove('wink'), 170); };

/* ---------- island log: real coastline (Natural Earth), route, clock ---------- */
const malta = [[14.55,35.89],[14.564,35.869],[14.568,35.846],[14.56,35.83],[14.55,35.836],[14.532,35.822],[14.528,35.814],[14.528,35.802],[14.51,35.807],[14.474,35.812],[14.424,35.824],[14.38,35.842],[14.362,35.866],[14.344,35.881],[14.344,35.912],[14.337,35.947],[14.334,35.962],[14.323,35.972],[14.334,35.982],[14.348,35.989],[14.362,35.993],[14.377,35.994],[14.37,35.984],[14.348,35.972],[14.427,35.966],[14.445,35.96],[14.478,35.937],[14.506,35.928],[14.514,35.92],[14.514,35.901],[14.521,35.9]];
const gozo = [[14.258,36.075],[14.283,36.069],[14.316,36.052],[14.334,36.035],[14.323,36.026],[14.305,36.026],[14.276,36.016],[14.24,36.015],[14.222,36.02],[14.2,36.026],[14.186,36.035],[14.19,36.045],[14.182,36.065],[14.197,36.069]];
const route = [[14.55,35.836],[14.56,35.815],[14.535,35.79],[14.5,35.793],[14.457,35.806],[14.41,35.814],[14.36,35.836],[14.332,35.868],[14.324,35.91],[14.314,35.95],[14.306,35.98],[14.32,36.006],[14.345,36.014],[14.395,35.992],[14.45,35.976],[14.495,35.948],[14.528,35.918],[14.526,35.903]];
const at = [0, 0, 4, 11, 11.4, 16, 17]; /* route index for each story key */
const P = ([a, b]) => [(a - 14.17) * 235, (36.085 - b) * 290], path = p => p.map((q, i) => (i ? 'L' : 'M') + P(q).map(n => n.toFixed(1))).join('');
$('#land').innerHTML = `<path d="${path(malta)}Z"/><path d="${path(gozo)}Z"/><ellipse cx="${P([14.336, 0])[0]}" cy="${P([0, 36.012])[1]}" rx="3" ry="2"/>`;
$('#way').setAttribute('d', path(route));
const times = [6.5, 7, 9.5, 12.5, 13.25, 20.08, 21.67], places = ['Marsaxlokk', 'Marsaxlokk', 'Blue Grotto', 'Comino', 'Under Comino', 'Valletta', 'Valletta'];
const lerpAt = (arr, s) => { const i = Math.min(arr.length - 2, Math.floor(s)); return arr[i] + (arr[i + 1] - arr[i]) * (s - i); };

/* ---------- story position: 0 at the hero, 1 at the paint section, and so on ---------- */
const stops = $$('[data-k]'); let marks = [];
const measure = () => { marks = stops.map((s, i) => { const r = s.getBoundingClientRect(); return i ? r.top + scrollY + (innerWidth < 820 ? r.height * .68 : r.height / 2) - innerHeight / 2 : 0; }); };
const story = () => { const y = scrollY; for (let i = 0; i < marks.length - 1; i++) if (y < marks[i + 1]) return i + Math.max(0, (y - marks[i]) / (marks[i + 1] - marks[i])); return marks.length - 1; };
let ui = '', lastStop = 0;
const tick = () => {
  const s = story(); boat.story = s;
  const i = Math.round(s), c = stops[i].dataset.ui === 'lite' ? '#fff' : '#08263f';
  if (c !== ui) document.documentElement.style.setProperty('--ui', ui = c);
  const h = Math.round(lerpAt(times, s) * 12) / 12; $('#clock').textContent = hh(h); $('#place').textContent = places[i];
  const k = lerpAt(at, s), n = Math.floor(k), f = k - n, a = route[n], b = route[Math.min(n + 1, route.length - 1)], here = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  $('#gone').setAttribute('d', path([...route.slice(0, n + 1), here])); const q = P(here); $('#dot').setAttribute('cx', q[0]); $('#dot').setAttribute('cy', q[1]);
  const r = $('#solid').getBoundingClientRect(), v = innerHeight, foot = $('footer').getBoundingClientRect().top;
  boat.hidden = r.top < -v * .12 && r.bottom > v * 1.12;
  $('#log').classList.toggle('off', r.top < v && r.bottom > v * .3 || foot < v || innerWidth < 820 && s > 5.4);
  document.documentElement.classList.toggle('moved', scrollY > 90);
  if (i !== lastStop) { lastStop = i; wink(); }
};
addEventListener('scroll', tick, { passive: true });
new ResizeObserver(() => { measure(); tick(); }).observe(document.body); measure(); tick();
/* both small eyes follow the pointer */
addEventListener('pointermove', e => { for (const b of [$('#mk'), $('#eye [data-ball]')]) { const r = b.getBoundingClientRect(), n = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); b.setAttribute('transform', `translate(${(Math.cos(n) * 4).toFixed(1)} ${(Math.sin(n) * 1.8).toFixed(1)})`); } }, { passive: true });
}
