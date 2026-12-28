'use strict';
/* Hülle der Probe: Anmeldung, Fotos und die Brücke zur Oberfläche von PaperDarko. */
window.PROBE_APP = (() => {
const $ = id => document.getElementById(id);
// In einer fremden Seite eingebettet zeigt die App nichts, sonst könnte jemand Klicks unterschieben
if (window.top !== window.self) { document.body.replaceChildren(); throw new Error('Bitte öffne PaperDarko direkt.'); }
let geraet = null, ich = null, versatz = 0, zuletztGut = null, sendet = false, meldeUhr = 0, oeffneTor;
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

/* Anmeldung: Jedes Gerät hat einen eigenen Schlüssel, den auch dieses Skript nicht auslesen kann. Google bestätigt einmal,
   wem das Gerät gehört, danach unterschreibt das Gerät jede Anfrage selbst.
   Die ganze Seite geht zu Google, denn dessen eigenes Anmeldefenster bleibt in installierten Apps weiß. */
const HIER = location.origin + location.pathname.replace(/[^/]*$/, '');
const ANFRAGE = 'probe-anfrage', HINWEIS = 'probe-hinweis';
const VERFAHREN = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const zeichen = text => new TextEncoder().encode(text);
const base64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function neuesGeraet() {
  const paar = await crypto.subtle.generateKey({ ...VERFAHREN, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, false, ['sign', 'verify']);
  const { n } = await crypto.subtle.exportKey('jwk', paar.publicKey);
  const kennung = [...new Uint8Array(await crypto.subtle.digest('SHA-256', zeichen('paperdarko-geraet-1.' + n)))].map(b => b.toString(16).padStart(2, '0')).join('');
  return { kennung, n, schluessel: paar.privateKey };
}
/* So steht das Gerät in der Liste "Angemeldete Geräte". */
function geraetName() {
  const a = navigator.userAgent, art = [[/Android/, 'Android'], [/iPhone|iPad/, 'iPhone oder iPad'], [/Windows/, 'Windows'], [/Mac/, 'Mac'], [/Linux/, 'Linux']].find(x => x[0].test(a));
  const programm = [[/Firefox/, 'Firefox'], [/Edg/, 'Edge'], [/Chrome/, 'Chrome'], [/Safari/, 'Safari']].find(x => x[0].test(a));
  return (art ? art[1] : 'Gerät') + (programm ? ', ' + programm[1] : '');
}

async function geheZuGoogle() {
  const neu = await neuesGeraet(), zustand = crypto.randomUUID() + crypto.randomUUID();
  await speicher('geraet', 'readwrite', s => s.put(neu, 'neu'));
  sessionStorage.setItem(ANFRAGE, zustand);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: PROBE.clientId, redirect_uri: HIER,
    response_type: 'id_token', scope: 'openid email profile', state: zustand, nonce: neu.kennung, hl: 'de', prompt: 'select_account' }));
}
/* Liest Googles Antwort aus der Adresse und entfernt sie dort sofort. Gilt nur, wenn sie zur eigenen Anfrage passt. */
function holeAntwort() {
  const teile = new URLSearchParams(location.hash.slice(1));
  if (location.search || location.hash) history.replaceState(null, '', './');
  if (!teile.has('id_token') && !teile.has('error')) return null;
  const zustand = sessionStorage.getItem(ANFRAGE);
  sessionStorage.removeItem(ANFRAGE);
  if (!zustand || teile.get('state') !== zustand) return { fehler: 'Die Anmeldung passte nicht zu dieser App. Bitte noch einmal.' };
  return teile.has('error') ? { fehler: 'Die Anmeldung wurde abgebrochen.' } : { ausweis: teile.get('id_token') };
}
/* Ob der Ausweis echt ist und zu diesem Gerät gehört, prüft der Unterbau. */
async function meldeAn(ausweis) {
  const neu = await speicher('geraet', 'readonly', s => s.get('neu'));
  if (!neu) return zeigeAnmeldung('Die Anmeldung passte nicht zu dieser App. Bitte noch einmal.');
  melde('Einen Moment …');
  try { await sende(neu, 'anmelden', { n: neu.n, name: geraetName(), ausweis }); }
  catch (e) { return zeigeAnmeldung(e.message); }
  await speicher('geraet', 'readwrite', s => { s.delete('neu'); return s.put(neu, 'jetzt'); });
  geraet = neu; await oeffne();
}
/* Öffnet die App, sobald der Unterbau das Gerät bestätigt. Ohne Netz versucht sie es weiter. */
async function oeffne() {
  try { ich = await ruf('ich'); } catch (e) {
    if (e.code !== 'NETZ' && e.code !== 'BESETZT') return zeigeAnmeldung(e.message);
    melde('Keine Verbindung. Sobald es wieder geht, öffnet sich die App.');
    await zeigeStand();
    return void setTimeout(oeffne, 4000);
  }
  $('pWer').textContent = 'Angemeldet als ' + ich.name + ', auf diesem Gerät bis ' + new Date(ich.bis).toLocaleDateString('de-DE') + '. Hier kannst du ansehen, suchen und speichern. Ändern geht weiter im bisherigen PaperDarko.';
  zeigeTor(false); melde(''); oeffneTor(); await lade();
}
function zeigeAnmeldung(text = '') {
  zeigeTor(true); melde(text);
  $('pAnmelden').hidden = false; $('pAnmelden').disabled = false;
}
/* Entfernt den Schlüssel und lädt neu, damit nichts von der bisherigen Person in der Seite bleibt. */
async function raus(text = '') {
  zeigeTor(true); schliesseKamera(); geraet = null; ich = null;
  if (text) sessionStorage.setItem(HINWEIS, text);
  await speicher('geraet', 'readwrite', s => s.clear()).catch(() => {});
  location.replace('./');
  return new Promise(() => {});
}

/* Schickt eine unterschriebene Anfrage. text/plain hält sie einfach: Apps Script beantwortet keine Vorab-Anfragen des Browsers. */
async function sende(mit, aktion, angaben = {}, nochmal = true) {
  const text = JSON.stringify({ geraet: mit.kennung, aktion, angaben, zeit: Date.now() + versatz, einmal: crypto.randomUUID() });
  const unterschrift = base64url(await crypto.subtle.sign(VERFAHREN.name, mit.schluessel, zeichen(text)));
  let antwort;
  try {
    const r = await fetch(PROBE.adresse, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', body: JSON.stringify({ text, unterschrift }) });
    antwort = await r.json();
  } catch (e) { throw Object.assign(new Error('Keine Verbindung.'), { code: 'NETZ' }); }
  if (antwort.ok) { zuletztGut = { uhr: Date.now(), lauf: performance.now() }; return antwort.wert; }
  // Geht die Uhr des Geräts falsch, zählt ab jetzt die des Unterbaus
  if (antwort.code === 'ZEIT' && nochmal) { versatz = antwort.zeit - Date.now(); return sende(mit, aktion, angaben, false); }
  throw Object.assign(new Error(antwort.meldung), { code: antwort.code });
}
async function ruf(aktion, angaben) {
  const mit = geraet;
  if (!mit) throw Object.assign(new Error('Bitte melde dich an.'), { code: 'ANMELDEN' });
  try { return await sende(mit, aktion, angaben); } catch (e) {
    if (e.code === 'ANMELDEN') return raus('Bitte melde dich neu an.');
    throw e;
  }
}

/* Wird ein verlorenes Gerät gesperrt, soll auch ein offenes Dokument verschwinden. Beim Verlassen wird deshalb verdeckt.
   War die letzte Antwort eben erst gut, ist beim Zurückkommen sofort alles wieder da, sonst erst nach einer neuen. */
const verdecke = ja => document.documentElement.toggleAttribute('data-verdeckt', ja);
const istVerdeckt = () => document.documentElement.hasAttribute('data-verdeckt');
/* Zwei Uhren: Die des Geräts lässt sich zurückstellen, die laufende bleibt auf manchen Geräten im Ruhezustand stehen. */
function ebenGut() {
  const her = zuletztGut ? [Date.now() - zuletztGut.uhr, performance.now() - zuletztGut.lauf] : [-1];
  return her.every(ms => ms >= 0 && ms < 60e3);
}
let schautNach = false;
async function schauNach() {
  if (schautNach || !ich || document.hidden) return;
  if (istVerdeckt() && ebenGut()) return verdecke(false);
  schautNach = true;
  try { await ruf('ich'); if (!document.hidden) { if (istVerdeckt()) melde(''); verdecke(false); } }
  catch (e) { if (istVerdeckt()) { melde(e.message); setTimeout(schauNach, 3000); } }
  finally { schautNach = false; }
}
const verlassen = () => { if (ich) verdecke(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) verlassen(); else schauNach(); });
window.addEventListener('pageshow', e => { if (e.persisted) { verlassen(); schauNach(); } });
setInterval(schauNach, 5 * 60e3);

function zeile(links, rechts) {
  const z = document.createElement('div'), l = document.createElement('span'), r = document.createElement('span');
  z.className = 'reihe'; l.className = 'text'; r.className = 'rechts';
  l.textContent = links; r.textContent = rechts;
  z.append(l, r); return z;
}

async function lade() {
  try {
    const d = await ruf('liste');
    $('pAufnahmen').replaceChildren(...d.aufnahmen.map(x => zeile(new Date(x.um).toLocaleString('de-DE'), Math.round(x.groesse / 1024) + ' KB')));
    await sendeWartende();
  } catch (e) { melde(e.message); }
}

/* Ein gesperrtes Gerät kommt sofort nicht mehr hinein. Dieses hier geht mit "Abmelden" hinaus. */
async function zeigeGeraete() {
  try {
    const alle = await ruf('geraete');
    $('pGeraete').replaceChildren(...alle.map(g => {
      const z = zeile(g.name + (alle.some(x => x.person !== g.person) ? ' (' + g.person + ')' : ''), g.dieses ? 'dieses Gerät' : ''), k = document.createElement('button');
      z.title = 'Angemeldet seit ' + new Date(g.seit).toLocaleString('de-DE');
      if (g.dieses) return z;
      k.className = 'neben klein'; k.textContent = 'Sperren';
      k.addEventListener('click', async () => {
        k.disabled = true;
        try { await ruf('sperren', { geraet: g.geraet }); melde('Gerät gesperrt.'); } catch (e) { melde(e.message); }
        await zeigeGeraete();
      });
      z.lastChild.append(k); return z;
    }));
  } catch (e) { melde(e.message); }
}

/* Die Datenbank des Browsers: "wartet" hält Aufnahmen, bis der Unterbau sie bestätigt hat, "geraet" den Schlüssel. */
const speicher = (lager, art, tu) => new Promise((ja, nein) => {
  const o = indexedDB.open('probe', 2);
  o.onupgradeneeded = () => {
    const da = o.result.objectStoreNames;
    if (!da.contains('wartet')) o.result.createObjectStore('wartet', { keyPath: 'kennung' });
    if (!da.contains('geraet')) o.result.createObjectStore('geraet');
  };
  o.onerror = () => nein(o.error);
  o.onsuccess = () => {
    const t = o.result.transaction(lager, art), a = tu(t.objectStore(lager));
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
  try { await speicher('wartet', 'readwrite', s => { let a; bilder.forEach(bild => { a = s.add({ kennung: crypto.randomUUID(), bild, von }); }); return a; }); }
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
    if (bild) await speicher('wartet', 'readwrite', s => s.put({ kennung, bild, von: null }));
    await lager.delete(anfrage);
  }
}

async function zeigeStand() {
  const alle = await speicher('wartet', 'readonly', s => s.getAll());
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
  await speicher('wartet', 'readwrite', s => {
    if (!senden) return s.delete(kennung);
    const a = s.get(kennung);
    a.onsuccess = () => { if (a.result && !a.result.von) s.put({ ...a.result, von }); };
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
        await speicher('wartet', 'readwrite', s => s.delete(w.kennung));
        gesendet++;
      } catch (e) {
        if (!ENDGUELTIG.includes(e.code)) throw e;
        await speicher('wartet', 'readwrite', s => s.put({ ...w, abgelehnt: e.message }));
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

/* Brücke: Die Oberfläche spricht mit google.script.run. Lesen beantwortet der Unterbau, das hier bleibt auf dem Gerät. */
const AUSSEHEN = 'probe-aussehen';
const aussehen = () => { try { return JSON.parse(localStorage.getItem(AUSSEHEN)) || {}; } catch (e) { return {}; } };
const LOKAL = {
  apiHochladen: async (name, typ, base64) => { await merke(bilderAus(base64)); return true; },
  // Fotos gehen beim Ablegen schon an den Unterbau, der Eingang ist hier immer leer
  apiJetztPruefen: () => ({ belegt: false, neu: [] }),
  apiNachtragen: () => { throw new Error('Nachträge gehen hier noch nicht. Nimm dafür das bisherige PaperDarko.'); },
  apiStil: s => { const a = { stil: s.stil, tiere: s.tiere, bewegung: s.bewegung }; localStorage.setItem(AUSSEHEN, JSON.stringify(a)); return a; }
};
async function beantworteRuf(name, angaben) {
  await offen;
  if (Object.hasOwn(LOKAL, name)) return LOKAL[name](...angaben);
  const wert = await ruf('ruf', { name, angaben });
  if (name === 'apiStart') { const a = aussehen(); ['stil', 'tiere', 'bewegung'].forEach(k => { if (a[k] !== undefined) wert.einstellungen[k] = a[k]; }); }
  return wert;
}
function verbindeOberflaeche() {
  const laeufer = (ok, nein) => new Proxy({}, { get: (_, name) => name === 'withSuccessHandler' ? f => laeufer(f, nein) : name === 'withFailureHandler' ? f => laeufer(ok, f) :
    (...angaben) => { beantworteRuf(name, angaben).then(ok, nein); } });
  window.google = { script: { run: laeufer(() => {}, () => {}) } };
  // Beispiele haben keine Datei bei Google
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    // Der Export bietet seine Datei als Download aus dem Arbeitsspeicher an
    if (!a || a.href.startsWith('https://platform.claude.com/') || (a.protocol === 'blob:' && a.hasAttribute('download'))) return;
    e.preventDefault();
    melde('Zu den Beispielen gibt es keine Datei bei Google.');
  });
  const beobachter = new MutationObserver(() => {
    const ort = document.documentElement.getAttribute('data-ort');
    $('pStand').hidden = ort !== 'neu'; $('pKonto').hidden = ort !== 'mehr';
    pflegeVerlauf();
  });
  beobachter.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ort'] });
  beobachter.observe(document.body, { childList: true });
  SCHICHTEN.forEach(([id]) => beobachter.observe($(id), { attributes: true, attributeFilter: ['hidden'] }));
  window.addEventListener('popstate', zurueckGedrueckt);
}

$('pAbmelden').addEventListener('click', async () => {
  // Ohne Netz bliebe das Gerät im Unterbau angemeldet, deshalb erst dort abmelden
  try { await ruf('abmelden'); } catch (e) { return melde(e.message + ' Du bist noch angemeldet.'); }
  raus();
});
$('pAnmelden').addEventListener('click', () => { $('pAnmelden').disabled = true; geheZuGoogle().catch(() => zeigeAnmeldung('Dieses Gerät kann sich hier nicht anmelden.')); });
$('pGeraeteKasten').addEventListener('toggle', e => { if (e.target.open) zeigeGeraete(); });
$('pFrageJa').addEventListener('click', () => beantworte(true));
$('pFrageNein').addEventListener('click', () => beantworte(false));
$('pAbgelehntWeg').addEventListener('click', async () => {
  const von = ich && ich.id;
  for (const w of await speicher('wartet', 'readonly', s => s.getAll())) if (w.abgelehnt && w.von === von) await speicher('wartet', 'readwrite', s => s.delete(w.kennung));
  await zeigeStand();
});
window.addEventListener('online', sendeWartende);

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const antwort = holeAntwort(), hinweis = sessionStorage.getItem(HINWEIS) || '';
  sessionStorage.removeItem(HINWEIS); localStorage.removeItem('probe-angemeldet');
  zeigeTor(true); verbindeOberflaeche();
  if (!PROBE.clientId || !PROBE.adresse) return melde('Die Probe ist noch nicht eingerichtet.');
  if ('caches' in window) await merkeGeteilte();
  await zeigeStand();
  if (antwort && antwort.ausweis) return meldeAn(antwort.ausweis);
  geraet = await speicher('geraet', 'readonly', s => s.get('jetzt'));
  if (geraet && !antwort) return oeffne();
  zeigeAnmeldung(antwort ? antwort.fehler : hinweis);
})();
return { ausFotos: ja => { selbstGebaut = ja; }, kamerafenster };
})();
