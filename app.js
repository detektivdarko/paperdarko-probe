'use strict';
const $ = id => document.getElementById(id);
let ausweis = null, ich = null, uhr = 0, sendet = false;
const ENDGUELTIG = ['UNGUELTIG', 'ZU_GROSS'];
const melde = text => { $('meldung').textContent = text; };

/* Anmeldung: Google gibt der Seite einen Ausweis, der eine Stunde gilt. Er bleibt nur im Arbeitsspeicher. */
function anmeldungBereit() {
  if (!PROBE.clientId || !PROBE.adresse) return melde('Die Probe ist noch nicht eingerichtet.');
  google.accounts.id.initialize({ client_id: PROBE.clientId, auto_select: true, callback: a => meldeAn(a.credential) });
  zeigeAnmeldung();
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
  uhr = setTimeout(() => { zeigeAnmeldung(); melde('Bitte melde dich neu an.'); }, Math.max(0, d.exp * 1000 - Date.now()));
  $('abmelden').hidden = false;
  melde(''); lade();
}
/* Entfernt alles, was zur bisherigen Person gehört. */
function leere() {
  clearTimeout(uhr); ausweis = null; ich = null;
  $('inhalt').hidden = $('abmelden').hidden = $('frage').hidden = true;
  $('wer').textContent = 'Nur Testdaten';
  $('liste').replaceChildren(); $('aufnahmen').replaceChildren();
}
function zeigeAnmeldung() {
  leere();
  $('anmelden').hidden = false;
  if (!window.google || !google.accounts) return;
  google.accounts.id.renderButton($('anmelden'), { theme: 'filled_blue', size: 'large', locale: 'de' });
  google.accounts.id.prompt();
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

function zeile(oben, unten) {
  const li = document.createElement('li'), b = document.createElement('div'), u = document.createElement('div');
  b.textContent = oben; u.textContent = unten; u.className = 'hinweis';
  li.append(b, u); return li;
}

async function lade() {
  const start = performance.now(), fuer = ich;
  try {
    const d = await ruf('liste');
    if (ich !== fuer) return; // inzwischen abgemeldet oder jemand anderes
    $('anmelden').hidden = true; $('inhalt').hidden = false;
    $('wer').textContent = 'Angemeldet als ' + d.person;
    $('liste').replaceChildren(...d.dokumente.map(x => zeile(x.nummer + ' ' + x.titel, x.absender)));
    $('aufnahmen').replaceChildren(...d.aufnahmen.map(x => zeile(new Date(x.um).toLocaleString('de-DE'), Math.round(x.groesse / 1024) + ' KB')));
    melde('Geladen in ' + ((performance.now() - start) / 1000).toFixed(1) + ' Sekunden.');
    await sendeWartende();
  } catch (e) { if (ich === fuer || !ich) melde(e.message); }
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

async function nimmAuf(datei) {
  const von = ich && ich.id;
  if (!von) return melde('Bitte melde dich zuerst an.');
  let bild;
  try { bild = await verkleinere(datei); } catch (e) { return melde('Dieses Bild lässt sich nicht öffnen.'); }
  try { await speicher('readwrite', s => s.add({ kennung: crypto.randomUUID(), bild, von })); } catch (e) { return melde('Das Foto konnte nicht gemerkt werden.'); }
  await sendeWartende();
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
  $('wartet').textContent = [zahl(meine.length, 'Foto wartet aufs Senden.', 'Fotos warten aufs Senden.'),
    zahl(fremd.length, 'Foto wartet auf die Anmeldung der Person, die es aufgenommen hat.', 'Fotos warten auf die Anmeldung der Person, die sie aufgenommen hat.'),
    ich ? '' : zahl(geteilt.length, 'geteiltes Foto wartet auf deine Anmeldung.', 'geteilte Fotos warten auf deine Anmeldung.'),
    zahl(abgelehnt.length, 'Foto wurde abgelehnt.', 'Fotos wurden abgelehnt.')].filter(Boolean).join(' ');
  $('abgelehntWeg').hidden = !abgelehnt.length;
  const f = ich && geteilt[0];
  $('frage').hidden = !f;
  if (f) { $('frage').dataset.kennung = f.kennung; $('frageBild').src = 'data:image/jpeg;base64,' + f.bild; $('frageText').textContent = 'Geteiltes Foto als ' + ich.name + ' senden?'; }
  else $('frageBild').removeAttribute('src');
  return meine;
}

async function beantworte(senden) {
  const kennung = $('frage').dataset.kennung, von = ich && ich.id;
  if (!von) return;
  await speicher('readwrite', s => {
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
  if (gesendet && ich) await lade();
}

$('abmelden').addEventListener('click', () => { google.accounts.id.disableAutoSelect(); zeigeAnmeldung(); melde('Abgemeldet.'); zeigeStand(); });
$('frageJa').addEventListener('click', () => beantworte(true));
$('frageNein').addEventListener('click', () => beantworte(false));
$('abgelehntWeg').addEventListener('click', async () => {
  const von = ich && ich.id;
  for (const w of await speicher('readonly', s => s.getAll())) if (w.abgelehnt && w.von === von) await speicher('readwrite', s => s.delete(w.kennung));
  await zeigeStand();
});
$('foto').addEventListener('click', () => $('datei').click());
$('datei').addEventListener('change', e => { const d = e.target.files[0]; e.target.value = ''; if (d) nimmAuf(d); });
window.addEventListener('online', sendeWartende);

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (location.search) history.replaceState(null, '', './');
  if ('caches' in window) await merkeGeteilte();
  if (!navigator.onLine) melde('Kein Netz. Aufnahmen aus „Teilen“ werden gemerkt.');
  await sendeWartende();
})();
