'use strict';
/* Hülle der Probe: Anmeldung, Fotos und die Brücke zur Oberfläche von PaperDarko. */
window.PROBE_APP = (() => {
const $ = id => document.getElementById(id);
let ausweis = null, ich = null, uhr = 0, sendet = false, meldeUhr = 0, oeffneTor;
const ENDGUELTIG = ['UNGUELTIG', 'ZU_GROSS'];
/* Vor der Anmeldung steht die Meldung auf der Anmeldeseite, danach kurz am unteren Rand. */
function melde(text) {
  const zu = !$('pTor').hidden;
  $('pTorMeldung').textContent = zu ? text : '';
  $('pMeldung').textContent = zu ? '' : text;
  clearTimeout(meldeUhr);
  meldeUhr = setTimeout(() => { $('pMeldung').textContent = ''; }, 6000);
}
/* Die Oberfläche ruft den Server erst, wenn jemand angemeldet ist. */
const offen = new Promise(ja => { oeffneTor = ja; });
function zeigeTor(zu) {
  $('pTor').hidden = !zu;
  document.documentElement.toggleAttribute('data-zu', zu);
}

/* Anmeldung: Die ganze Seite geht zu Google und kommt mit einem Ausweis zurück, der eine Stunde gilt.
   Googles eigenes Anmeldefenster bleibt in installierten Apps weiß, weil es die App nicht mehr findet.
   Der Ausweis bleibt nur im Arbeitsspeicher. */
const HIER = location.origin + location.pathname.replace(/[^/]*$/, '');
const GEMERKT = 'probe-angemeldet', ANFRAGE = 'probe-anfrage';
const zufall = () => crypto.randomUUID() + crypto.randomUUID();

function geheZuGoogle(still) {
  const anfrage = { zustand: zufall(), einmal: zufall(), still: !!still };
  sessionStorage.setItem(ANFRAGE, JSON.stringify(anfrage));
  const angaben = { client_id: PROBE.clientId, redirect_uri: HIER, response_type: 'id_token', scope: 'openid email profile',
    state: anfrage.zustand, nonce: anfrage.einmal, hl: 'de', prompt: still ? 'none' : 'select_account' };
  if (still) angaben.login_hint = localStorage.getItem(GEMERKT);
  const ziel = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(angaben);
  // Still ohne Eintrag im Verlauf, sonst führt die Zurück-Taste immer wieder zu Google
  if (still) location.replace(ziel); else location.assign(ziel);
}
/* Liest Googles Antwort aus der Adresse und entfernt sie dort sofort. Gilt nur, wenn sie zur eigenen Anfrage passt. */
function holeAntwort() {
  const teile = new URLSearchParams(location.hash.slice(1));
  if (location.search || location.hash) history.replaceState(null, '', './');
  if (!teile.has('id_token') && !teile.has('error')) return null;
  let anfrage = null, d = null;
  try { anfrage = JSON.parse(sessionStorage.getItem(ANFRAGE)); } catch (e) {}
  sessionStorage.removeItem(ANFRAGE);
  if (!anfrage || !anfrage.zustand || teile.get('state') !== anfrage.zustand) return { fehler: 'Die Anmeldung passte nicht zu dieser App. Bitte noch einmal.' };
  if (teile.has('error')) return { fehler: anfrage.still ? '' : 'Die Anmeldung wurde abgebrochen.' };
  const neu = teile.get('id_token');
  try { d = leseAusweis(neu); } catch (e) {}
  // Still darf nur dasselbe Konto wieder hinein, ein anderes braucht den Knopf
  if (d && anfrage.still && d.sub !== localStorage.getItem(GEMERKT)) return { fehler: '' };
  return d && d.nonce === anfrage.einmal ? { ausweis: neu } : { fehler: 'Die Anmeldung passte nicht zu dieser App. Bitte noch einmal.' };
}
/* Nur zum Anzeigen und Zuordnen gelesen. Ob der Ausweis echt ist, entscheidet allein der Unterbau. */
function leseAusweis(a) {
  const roh = atob(a.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(roh, z => z.charCodeAt(0))));
}
function meldeAn(neu) {
  leere();
  const d = leseAusweis(neu);
  ausweis = neu; ich = { id: d.sub, name: d.given_name || d.email };
  localStorage.setItem(GEMERKT, d.sub);
  uhr = setTimeout(() => { zeigeAnmeldung(); melde('Bitte melde dich neu an.'); }, Math.max(0, d.exp * 1000 - Date.now()));
  $('pAnmelden').hidden = true;
  melde('Einen Moment …'); lade();
}
/* Verdeckt alles und entfernt, was zur bisherigen Person gehört. */
function leere() {
  clearTimeout(uhr); ausweis = null; ich = null;
  zeigeTor(true);
  schliesseKamera();
  $('pFrage').hidden = true;
  $('pWer').textContent = '';
  $('pAufnahmen').replaceChildren();
}
function zeigeAnmeldung() {
  leere();
  $('pAnmelden').hidden = false;
}

/* text/plain hält die Anfrage einfach: Apps Script beantwortet keine Vorab-Anfragen des Browsers. */
async function ruf(aktion, angaben) {
  const mit = ausweis;
  let antwort;
  try {
    const r = await fetch(PROBE.adresse, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      credentials: 'omit', body: JSON.stringify({ ...angaben, aktion, ausweis: mit }) });
    antwort = await r.json();
  } catch (e) { throw Object.assign(new Error('Keine Verbindung.'), { code: 'NETZ' }); }
  if (antwort.ok) return antwort.wert;
  if (antwort.code === 'ANMELDEN' && mit === ausweis) zeigeAnmeldung();
  throw Object.assign(new Error(antwort.meldung), { code: antwort.code });
}

/* "Online" heißt nur, dass ein Netz da ist. HEAD geht am Zwischenspeicher vorbei. */
const netzGeht = () => navigator.onLine ? fetch('config.js', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(4000) }).then(r => r.ok, () => false) : Promise.resolve(false);

function zeile(links, rechts) {
  const z = document.createElement('div'), l = document.createElement('span'), r = document.createElement('span');
  z.className = 'reihe'; l.className = 'text'; r.className = 'rechts';
  l.textContent = links; r.textContent = rechts;
  z.append(l, r); return z;
}

async function lade() {
  const fuer = ich;
  try {
    const d = await ruf('liste');
    if (ich !== fuer) return; // inzwischen abgemeldet oder jemand anderes
    $('pWer').textContent = 'Angemeldet als ' + d.person + '. Was du änderst, ist nach dem Neuladen wieder weg.';
    $('pAufnahmen').replaceChildren(...d.aufnahmen.map(x => zeile(new Date(x.um).toLocaleString('de-DE'), Math.round(x.groesse / 1024) + ' KB')));
    if (!$('pTor').hidden) { zeigeTor(false); melde(''); oeffneTor(); }
    await sendeWartende();
  } catch (e) {
    if (ich !== fuer && ich) return;
    melde(e.message);
    if (!$('pTor').hidden) $('pAnmelden').hidden = false;
  }
}

/* Aufnahmen warten in der Datenbank des Browsers, bis der Unterbau sie bestätigt hat. */
const speicher = (art, tu) => new Promise((ja, nein) => {
  const o = indexedDB.open('probe', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('wartet', { keyPath: 'kennung' });
  o.onerror = () => nein(o.error);
  o.onsuccess = () => {
    const t = o.result.transaction('wartet', art), a = tu(t.objectStore('wartet'));
    t.oncomplete = () => { o.result.close(); ja(a.result); };
    t.onerror = t.onabort = () => { o.result.close(); nein(t.error); };
  };
});

async function verkleinere(datei) {
  const bild = await createImageBitmap(datei);
  const f = Math.min(1, 2000 / Math.max(bild.width, bild.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bild.width * f)); c.height = Math.max(1, Math.round(bild.height * f));
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bild, 0, 0, c.width, c.height); bild.close();
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

/* Merkt Fotos zum Senden. Fertig, sobald sie sicher in der Datenbank liegen, das Senden läuft danach. */
async function merke(bilder) {
  const von = ich && ich.id;
  if (!von) throw new Error('Bitte melde dich zuerst an.');
  if (!bilder.length) return melde('Ausgewählte PDF-Dateien bleiben in der Probe auf dem Gerät.');
  try { await speicher('readwrite', s => { let a; bilder.forEach(bild => { a = s.add({ kennung: crypto.randomUUID(), bild, von }); }); return a; }); }
  catch (e) { throw new Error('Das Foto konnte nicht gemerkt werden.'); }
  sendeWartende();
}
/* Die Oberfläche baut aus den Seiten eine PDF. Der Probe-Server nimmt nur Fotos, deshalb holt das hier die Bilder wieder heraus.
   Gewählte PDF-Dateien geben nie Bilder her, auch wenn PaperDarko sie früher selbst gebaut hat. */
let selbstGebaut = false;
function bilderAus(base64) {
  if (!selbstGebaut) return [];
  const roh = atob(base64), bilder = [], suche = /\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/g;
  for (let t; (t = suche.exec(roh));) { bilder.push(btoa(roh.substr(suche.lastIndex, +t[1]))); suche.lastIndex += +t[1]; }
  return bilder;
}

/* Geteilte Fotos gehören noch niemandem. Sie gehen erst raus, wenn jemand Angemeldetes zustimmt. */
async function merkeGeteilte() {
  const lager = await caches.open('probe-geteilt');
  for (const anfrage of await lager.keys()) {
    const kennung = new URL(anfrage.url).searchParams.get('kennung');
    let bild;
    try { bild = await verkleinere(await (await lager.match(anfrage)).blob()); } catch (e) { melde('Ein geteiltes Bild lässt sich nicht öffnen.'); }
    // Erst merken, dann löschen. Dieselbe Kennung verhindert doppelte Einträge.
    if (bild) await speicher('readwrite', s => s.put({ kennung, bild, von: null }));
    await lager.delete(anfrage);
  }
}

async function zeigeStand() {
  const alle = await speicher('readonly', s => s.getAll());
  const meine = alle.filter(w => ich && w.von === ich.id && !w.abgelehnt), fremd = alle.filter(w => w.von && !w.abgelehnt && !(ich && w.von === ich.id));
  const geteilt = alle.filter(w => !w.von), abgelehnt = alle.filter(w => ich && w.von === ich.id && w.abgelehnt);
  const zahl = (n, eins, mehr) => n ? (n === 1 ? '1 ' + eins : n + ' ' + mehr) : '';
  $('pWartet').textContent = $('pTorWartet').textContent = [zahl(meine.length, 'Foto wartet aufs Senden.', 'Fotos warten aufs Senden.'),
    zahl(fremd.length, 'Foto wartet auf die Anmeldung der Person, die es aufgenommen hat.', 'Fotos warten auf die Anmeldung der Person, die sie aufgenommen hat.'),
    ich ? '' : zahl(geteilt.length, 'geteiltes Foto wartet auf deine Anmeldung.', 'geteilte Fotos warten auf deine Anmeldung.'),
    zahl(abgelehnt.length, 'Foto wurde abgelehnt.', 'Fotos wurden abgelehnt.')].filter(Boolean).join(' ');
  $('pAbgelehntWeg').hidden = !abgelehnt.length;
  const f = ich && geteilt[0];
  $('pFrage').hidden = !f;
  if (f) { $('pFrage').dataset.kennung = f.kennung; $('pFrageBild').src = 'data:image/jpeg;base64,' + f.bild; $('pFrageText').textContent = 'Geteiltes Foto als ' + ich.name + ' senden?'; }
  else $('pFrageBild').removeAttribute('src');
  return meine;
}

async function beantworte(senden) {
  const kennung = $('pFrage').dataset.kennung, von = ich && ich.id;
  if (!von) return;
  await speicher('readwrite', s => {
    if (!senden) return s.delete(kennung);
    const a = s.get(kennung);
    a.onsuccess = () => { if (a.result && !a.result.von) { s.put({ ...a.result, von }); BEISPIEL.geteiltesFoto(a.result.bild); } };
    return a;
  });
  await zeigeStand(); await sendeWartende();
}

async function sendeWartende() {
  if (sendet) return;
  sendet = true;
  let gesendet = 0;
  try {
    for (;;) {
      const [w] = await zeigeStand();
      if (!w || !ich || w.von !== ich.id) break;
      melde('Sende …');
      try {
        await ruf('aufnahme', { kennung: w.kennung, bild: w.bild });
        await speicher('readwrite', s => s.delete(w.kennung));
        gesendet++;
      } catch (e) {
        if (!ENDGUELTIG.includes(e.code)) throw e;
        await speicher('readwrite', s => s.put({ ...w, abgelehnt: e.message }));
        melde(e.message);
      }
    }
  } catch (e) { melde(e.message + ' Das Foto bleibt gemerkt.'); }
  finally { sendet = false; await zeigeStand(); }
  if (gesendet && ich) { melde(gesendet === 1 ? 'Foto ist beim Probe-Server angekommen.' : gesendet + ' Fotos sind beim Probe-Server angekommen.'); await lade(); }
}

/* Die Kamera der Oberfläche läuft in einem Rahmen über der Seite. */
function kamerafenster() {
  schliesseKamera();
  const r = document.createElement('iframe');
  r.id = 'pKamera'; r.title = 'Dokument scannen'; r.allow = 'camera';
  document.body.append(r);
  r.contentWindow.close = () => r.remove();
  r.contentWindow.focus();
  return r.contentWindow;
}
function schliesseKamera() { const r = $('pKamera'); if (r) r.remove(); }

/* Zurück-Taste: schließt erst, was offen ist, und führt dann zur Übersicht. Jede offene Ebene hat ihren Eintrag im Verlauf. */
const SCHICHTEN = [['zuschnitt', 'zuAbbrechen'], ['termin', 'tAbbrechen'], ['frage', 'fAbbrechen'], ['helfer', 'hZu'], ['detail', 'zurueck']];
let gehtZurueck = false;
/* Die Knöpfe, die offene Ebenen schließen, die oberste zuerst */
function ebenen() {
  const kamera = $('pKamera'), ort = document.documentElement.getAttribute('data-ort');
  return [kamera && { click: () => (kamera.contentDocument.getElementById('fertig') || { click: schliesseKamera }).click() },
    ...SCHICHTEN.map(([id, knopf]) => !$(id).hidden && $(knopf)), ort && ort !== 'start' && document.querySelector('nav [data-seite="start"]')].filter(Boolean);
}
const imVerlauf = () => (history.state && history.state.ebenen) || 0;
function pflegeVerlauf() {
  if (gehtZurueck) return;
  const soll = ebenen().length, ist = imVerlauf();
  for (let n = ist + 1; n <= soll; n++) history.pushState({ ebenen: n }, '');
  if (soll < ist) { gehtZurueck = true; history.go(soll - ist); }
}
function zurueckGedrueckt() {
  if (gehtZurueck) { gehtZurueck = false; return pflegeVerlauf(); }
  ebenen().slice(0, Math.max(0, ebenen().length - imVerlauf())).forEach(k => k.click());
}

/* Brücke: Die Oberfläche spricht mit google.script.run. Hier antwortet das Beispielregister. */
function verbindeOberflaeche() {
  const laeufer = (ok, nein) => new Proxy({}, { get: (_, name) => name === 'withSuccessHandler' ? f => laeufer(f, nein) : name === 'withFailureHandler' ? f => laeufer(ok, f) :
    (...angaben) => { offen.then(() => new Promise(r => setTimeout(r, 120))).then(() => BEISPIEL[name](...structuredClone(angaben))).then(structuredClone).then(ok, nein); } });
  window.google = { script: { run: laeufer(() => {}, () => {}) } };
  // Beispiele haben keine Datei bei Google
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    // Der Export bietet seine Datei als Download aus dem Arbeitsspeicher an
    if (!a || a.href.startsWith('https://platform.claude.com/') || (a.protocol === 'blob:' && a.hasAttribute('download'))) return;
    e.preventDefault();
    melde('In der Probe gibt es dazu keine Datei bei Google.');
  });
  const beobachter = new MutationObserver(() => {
    $('pStand').hidden = document.documentElement.getAttribute('data-ort') !== 'neu';
    pflegeVerlauf();
  });
  beobachter.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ort'] });
  beobachter.observe(document.body, { childList: true });
  SCHICHTEN.forEach(([id]) => beobachter.observe($(id), { attributes: true, attributeFilter: ['hidden'] }));
  window.addEventListener('popstate', zurueckGedrueckt);
}

// Beim Abmelden neu laden, damit nichts von der bisherigen Person im Speicher bleibt
$('pAbmelden').addEventListener('click', () => { localStorage.removeItem(GEMERKT); leere(); location.replace('./'); });
$('pAnmelden').addEventListener('click', () => geheZuGoogle(false));
$('pFrageJa').addEventListener('click', () => beantworte(true));
$('pFrageNein').addEventListener('click', () => beantworte(false));
$('pAbgelehntWeg').addEventListener('click', async () => {
  const von = ich && ich.id;
  for (const w of await speicher('readonly', s => s.getAll())) if (w.abgelehnt && w.von === von) await speicher('readwrite', s => s.delete(w.kennung));
  await zeigeStand();
});
window.addEventListener('online', sendeWartende);

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const antwort = holeAntwort();
  zeigeTor(true); verbindeOberflaeche();
  if (!PROBE.clientId || !PROBE.adresse) return melde('Die Probe ist noch nicht eingerichtet.');
  if ('caches' in window) await merkeGeteilte();
  if (antwort && antwort.ausweis) return meldeAn(antwort.ausweis);
  // Wer schon angemeldet war, wird beim Öffnen ohne Nachfrage wieder angemeldet. Klappt das nicht, erscheint der Knopf.
  if (!antwort && localStorage.getItem(GEMERKT) && await netzGeht()) return geheZuGoogle(true);
  zeigeAnmeldung();
  melde(antwort ? antwort.fehler : '');
  if (!navigator.onLine) melde('Kein Netz. Aufnahmen aus „Teilen“ werden gemerkt.');
  await sendeWartende();
})();
return { merke, bilderAus, ausFotos: ja => { selbstGebaut = ja; }, melde, kamerafenster };
})();
