'use strict';
/* Beispielregister für die Probe. Alle Dokumente, Namen und Beträge sind erfunden.
   Es antwortet auf dieselben Aufrufe wie der Server von PaperDarko, lebt aber nur im Arbeitsspeicher:
   Nach dem Neuladen steht alles wieder am Anfang. Nur Aussehen und Schrift bleiben auf dem Gerät. */
window.BEISPIEL = (() => {
  const pad = (n, s = 2) => String(n).padStart(s, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const tag = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
  const heute = () => tag(0);
  const kopie = x => JSON.parse(JSON.stringify(x));
  const fehler = t => { throw new Error(t); };
  const suchform = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const zahl = s => { const m = String(s || '').replace(/\./g, '').replace(',', '.').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
  const deutsch = d => d.split('-').reverse().join('.');

  const AUSSEHEN = 'probe-aussehen';
  const einst = { intervall: 30, nachtpause: false, nachtVon: 23, nachtBis: 6, mail: 'sofort', mailStunde: 18, erinnerungTage: 3, kuendigungTage: 30,
    kategorien: ['Rechnung', 'Vertrag', 'Versicherung', 'Bank & Finanzen', 'Steuer', 'Gesundheit', 'Arbeit & Rente', 'Kassenbon & Garantie', 'Sonstiges'],
    kiste: 'Kiste', fachGroesse: 50, orte: ['Tresor'], mailAlsPdf: false, gruendlich: false, design: 'sonne', schrift: 16, stil: 'pixel', tiere: true, bewegung: true };
  let mailAbsender = ['ich@beispiel.example'];
  try { Object.assign(einst, JSON.parse(localStorage.getItem(AUSSEHEN))); } catch (e) { /* dann wie am Anfang */ }
  const merkeAussehen = () => { const a = {}; ['design', 'schrift', 'stil', 'tiere', 'bewegung'].forEach(k => { a[k] = einst[k]; }); try { localStorage.setItem(AUSSEHEN, JSON.stringify(a)); } catch (e) { /* nicht schlimm */ } };

  /* ---- Register ---- */
  let docs = [];
  const fach = nr => { const n = Math.ceil(+nr.slice(5) / einst.fachGroesse), g = einst.fachGroesse; return einst.kiste + ' ' + nr.slice(0, 4) + ', Fach ' + n + ' (' + pad((n - 1) * g + 1, 4) + '–' + pad(n * g, 4) + ')'; };
  function neu(eingang, x) {
    const jahr = eingang.slice(0, 4), n = Math.max(0, ...docs.concat(weg.map(w => w.doc)).filter(d => d.nummer.startsWith(jahr)).map(d => +d.nummer.slice(5))) + 1;
    const d = { nummer: jahr + '-' + pad(n, 4), titel: '', absender: '', kategorie: 'Sonstiges', dokumentdatum: eingang, zusammenfassung: '', betrag: '', frist: '', fristText: '', fristErledigt: '',
      ablageort: '', status: 'aktiv', kuendigenBis: '', verlaengerung: '', kuendigungsregel: '', gekuendigtAm: '', aufhebenBis: '', referenznummern: '', schlagworte: '', lesbarkeit: 'gut', volltext: '', notiz: '',
      aufPapier: eingang, eingangAm: eingang + ' 10:15', pruefen: '', datumUnklar: [], nachtraege: [], gehoertZu: [], termine: {}, bild: '', ...x };
    if (d.digital) { d.ablageort = 'nur digital'; d.aufPapier = ''; }
    if (!d.ablageort) d.ablageort = fach(d.nummer);
    delete d.digital;
    docs.push(d);
    return d;
  }
  let weg = [];
  const E = (vorTagen, titel, absender, kategorie, zusammenfassung, x) => neu(tag(-vorTagen), { titel, absender, kategorie, zusammenfassung, dokumentdatum: tag(-vorTagen - 3), volltext: titel + '\n' + absender + '\n' + zusammenfassung, ...x });
  E(170, 'Mietvertrag Wohnung', 'Hausverwaltung Muster', 'Vertrag', 'Mietvertrag über drei Zimmer mit Balkon und Kellerraum.', { betrag: '780,00 EUR', ablageort: 'Tresor', schlagworte: 'Miete, Wohnung' });
  E(165, 'Police Hausrat', 'Muster Versicherung', 'Versicherung', 'Hausratversicherung für die Wohnung, Fahrräder sind mitversichert.', { betrag: '96,00 EUR', kuendigenBis: tag(35), verlaengerung: '12', kuendigungsregel: '3 Monate zum Ende der Laufzeit', referenznummern: 'Vertrag HR-0001', schlagworte: 'Hausrat, Fahrrad' });
  E(140, 'Mobilfunkvertrag', 'Beispiel Mobil', 'Vertrag', 'Tarif mit 20 GB, Laufzeit 24 Monate.', { betrag: '14,99 EUR', kuendigenBis: tag(78), verlaengerung: '1', kuendigungsregel: '1 Monat zum Ende der Laufzeit', referenznummern: 'Kunde BM-4711', schlagworte: 'Handy' });
  E(121, 'Meldung zur Sozialversicherung', 'Musterfirma GmbH', 'Arbeit & Rente', 'Jährliche Meldung des Arbeitgebers für die Rente. Gut aufheben.', { schlagworte: 'Sozialversicherung, Rente' });
  E(96, 'Beitragsbescheid Krankenkasse', 'Beispiel-Krankenkasse', 'Gesundheit', 'Neuer Beitragssatz ab dem nächsten Monat.', { schlagworte: 'Sozialversicherung, Beitrag' });
  E(82, 'Einkommensteuerbescheid', 'Finanzamt Musterstadt', 'Steuer', 'Bescheid mit einer Erstattung. Der Betrag kommt auf das Konto.', { betrag: '312,40 EUR', frist: tag(-52), fristText: 'Einspruch möglich', fristErledigt: tag(-60), schlagworte: 'Steuer' });
  E(61, 'Kassenbon Wasserkocher', 'Elektro Muster', 'Kassenbon & Garantie', 'Kaufbeleg, zwei Jahre Gewährleistung.', { betrag: '39,99 EUR', lesbarkeit: 'schlecht', aufhebenBis: tag(-2), schlagworte: 'Garantie, Küche' });
  E(45, 'Fitnessstudio Mitgliedschaft', 'Studio Beispiel', 'Vertrag', 'Mitgliedschaft mit monatlicher Zahlung.', { betrag: '24,90 EUR', kuendigenBis: tag(16), verlaengerung: '6', kuendigungsregel: '4 Wochen zum Ende der Laufzeit', schlagworte: 'Sport' });
  E(33, 'Zahnarzt Kostenplan', 'Praxis Beispiel', 'Gesundheit', 'Kostenplan für eine Füllung. Bitte unterschreiben und zurückschicken.', { betrag: '118,00 EUR', frist: tag(-4), fristText: 'Unterschreiben und zurückschicken' });
  E(24, 'Kontoauszug', 'Beispielbank', 'Bank & Finanzen', 'Kontoauszug des letzten Monats.', { digital: true, schlagworte: 'Konto' });
  E(19, 'Rechnung Strom', 'Stadtwerke Musterstadt', 'Rechnung', 'Abschlag für Strom.', { betrag: '84,20 EUR', frist: tag(-6), fristText: 'Überweisen', fristErledigt: tag(-9), referenznummern: 'Kunde SW-1001' });
  E(12, 'Bescheid Grundsteuer', 'Stadt Musterstadt', 'Steuer', 'Grundsteuer für das nächste Jahr, zahlbar in vier Teilen.', { betrag: '96,50 EUR', frist: tag(14), fristText: 'Erste Rate überweisen' });
  E(4, 'Rechnung Fahrradwerkstatt', 'Radladen Muster', 'Rechnung', 'Inspektion und neue Bremsbeläge.', { betrag: '67,80 EUR', frist: tag(6), fristText: 'Überweisen', aufPapier: '', schlagworte: 'Fahrrad' });
  E(1, 'Neue Beitragsrechnung Hausrat', 'Muster Versicherung', 'Versicherung', 'Beitrag für das nächste Jahr.', { betrag: '99,00 EUR', frist: tag(21), fristText: 'Wird abgebucht, Konto prüfen', aufPapier: '', referenznummern: 'Vertrag HR-0001' });
  E(0, 'Einladung zur Hausversammlung', 'Hausverwaltung Muster', 'Sonstiges', 'Versammlung aller Mieter im Gemeinschaftsraum.', { aufPapier: '', datumUnklar: [['frist_datum', '32.13.']] });
  const verbinde = (a, b, an) => [[a, b], [b, a]].forEach(([x, y]) => { x.gehoertZu = x.gehoertZu.filter(n => n !== y.nummer).concat(an ? y.nummer : []); });
  docs[13].pruefen = 'ersetzt:' + docs[1].nummer;
  docs[0].nachtraege = [{ n: 1, id: 'beispiel', am: tag(-90), titel: 'Anpassung der Nebenkosten', gelesen: true, schlecht: false }];
  verbinde(docs[3], docs[4], true);

  let suchen = [{ name: 'Steuer', filter: { kategorie: 'Steuer' } }, { name: 'Fahrrad', filter: { q: 'Fahrrad' } }, { name: 'Versicherungen', filter: { kategorie: 'Versicherung' } }];
  let eingang = [], fehlerDateien = [{ id: 'f1', name: 'Foto unscharf.jpg', url: '#' }];
  let mailFragen = [{ id: 'm1', von: 'Onlineshop Beispiel <rechnung@shop.example>', betreff: 'Deine Rechnung', datum: tag(-1), grund: 'neu', url: '#' }];
  let staende = [], stand = null;
  const abbild = (am, vorher) => { const s = { id: 's' + (staende.length + 1), am, zeit: am + ' ' + (vorher || '12:00'), vorher: vorher || '', docs: kopie(docs), einst: JSON.stringify(einst) }; staende.unshift(s); return s; };
  stand = abbild(tag(-1)); stand.docs = stand.docs.slice(0, -2);

  /* ---- Rechnen wie der Server ---- */
  function naechste(bis, monate) {
    if (!bis || bis >= heute()) return bis;
    monate = parseInt(monate, 10) || 0;
    if (monate < 2) return '';
    const [j, m, t] = bis.split('-').map(Number);
    for (let n = 1; ; n++) { const ende = new Date(j, m + n * monate, 0).getDate(), d = iso(new Date(j, m - 1 + n * monate, Math.min(t, ende))); if (d >= heute()) return d; }
  }
  const FELDER = ['nummer', 'dokumentdatum', 'kategorie', 'absender', 'titel', 'zusammenfassung', 'betrag', 'frist', 'fristText', 'fristErledigt', 'ablageort', 'status', 'kuendigenBis', 'verlaengerung', 'kuendigungsregel', 'gekuendigtAm', 'aufhebenBis'];
  function kurz(d) {
    const k = {};
    FELDER.forEach(f => { k[f] = d[f]; });
    k.naechsteKuendigung = naechste(d.kuendigenBis, d.verlaengerung);
    k.ueberfaellig = !!d.frist && !d.fristErledigt && d.frist < heute();
    return k;
  }
  const aktiv = d => d.status === 'aktiv', papier = d => d.ablageort !== 'nur digital';
  function termine(d) {
    const k = kurz(d), s = {}, soll = { frist: aktiv(d) && !d.fristErledigt ? d.frist : '', kuendigung: aktiv(d) && !d.gekuendigtAm ? k.naechsteKuendigung : '' };
    Object.keys(soll).forEach(art => {
      const t = d.termine[art], datum = soll[art];
      if (t) s[art] = { lage: t.fuer === datum || t.behalten === (datum || 'ohne') ? 'drin' : datum ? 'anpassen' : 'entfernen', datum, eingetragen: t.datum };
      else if (datum && datum >= heute()) {
        const rest = Math.round((Date.parse(datum) - Date.parse(heute())) / 864e5);
        s[art] = { lage: 'anbieten', datum, erinnerung: [0, 1, 3, 7, 14, 28].filter(t => t <= (art === 'frist' ? 3 : 28) && t < rest).pop() || 0,
          titel: (art === 'frist' ? d.fristText || d.titel : 'Kündigen: ' + d.absender + ', ' + d.titel) + ' (' + d.nummer + ')' };
      }
    });
    return s;
  }
  const mitTermin = d => Object.assign(kurz(d), { termine: termine(d) });
  const finde = nr => docs.find(d => d.nummer === nr) || fehler('Nummer ' + nr + ' nicht gefunden.');
  const sortiert = l => l.filter((x, n) => x && l.indexOf(x) === n).sort((a, b) => a.localeCompare(b, 'de'));
  const nachZahl = l => { const z = {}; l.forEach(x => { z[x] = (z[x] || 0) + 1; }); return Object.keys(z).map(name => ({ name, anzahl: z[name] })).sort((a, b) => b.anzahl - a.anzahl); };
  function kuendigungen() {
    const da = [];
    docs.filter(d => aktiv(d) && d.kuendigenBis).forEach(d => { const k = Object.assign(mitTermin(d), { datei: '' }); if (k.naechsteKuendigung && !d.gekuendigtAm) da.push(k); });
    return da.sort((a, b) => (a.naechsteKuendigung < b.naechsteKuendigung ? -1 : 1));
  }
  function zuTun() {
    const offen = docs.filter(aktiv), fristen = offen.filter(d => d.frist && !d.fristErledigt).map(mitTermin);
    const jahr = heute().slice(0, 4), imJahr = docs.filter(d => d.nummer.startsWith(jahr)), hoechste = Math.max(0, ...imJahr.map(d => +d.nummer.slice(5)));
    const g = einst.fachGroesse, f = Math.max(1, Math.ceil(hoechste / g)), von = (f - 1) * g + 1;
    const monate = [5, 4, 3, 2, 1, 0].map(n => { const d = new Date(), m = iso(new Date(d.getFullYear(), d.getMonth() - n, 1)).slice(0, 7); return { monat: m, anzahl: docs.filter(x => x.dokumentdatum.startsWith(m)).length }; });
    return {
      uebersicht: { heute: heute(), suchen, kuendigungen: kuendigungen(), neueste: docs.slice(-5).reverse().map(d => Object.assign(kurz(d), { eingangAm: d.eingangAm.slice(0, 10) })),
        anzahl: docs.length, papier: docs.filter(papier).length, digital: docs.filter(d => !papier(d)).length,
        fach: { name: einst.kiste + ' ' + jahr + ', Fach ' + f, belegt: Math.max(0, hoechste - von + 1), groesse: g, papier: imJahr.filter(d => +d.nummer.slice(5) >= von && papier(d)).length },
        monate, kategorien: nachZahl(docs.map(d => d.kategorie)) },
      terminFragen: docs.filter(d => Object.keys(d.termine).length).map(mitTermin).filter(k => Object.values(k.termine).some(t => t.lage === 'anpassen' || t.lage === 'entfernen')),
      ueberfaellig: fristen.filter(k => k.ueberfaellig).sort((a, b) => (a.frist < b.frist ? 1 : -1)),
      naechste: fristen.filter(k => !k.ueberfaellig).sort((a, b) => (a.frist < b.frist ? -1 : 1)),
      papier: offen.filter(d => papier(d) && !d.aufPapier).map(kurz),
      datum: offen.filter(d => d.datumUnklar.length).map(d => Object.assign(kurz(d), { gelesen: d.datumUnklar })),
      pruefen: offen.filter(d => d.pruefen).map(d => { const [art, nr] = d.pruefen.split(':'), a = docs.find(x => x.nummer === nr && aktiv(x)); return Object.assign(kurz(d), { art, anderes: a ? kurz(a) : null }); }).filter(k => k.anderes),
      aussortieren: docs.filter(d => papier(d) && /^\d/.test(d.aufhebenBis) && d.aufhebenBis < heute()).map(kurz),
      schlecht: offen.filter(d => d.lesbarkeit === 'schlecht').map(kurz),
      nachtraege: offen.filter(d => d.nachtraege.some(n => !n.gelesen || n.vorschlag)).map(kurz),
      sicherung: [],
    };
  }
  function start() {
    return { kategorien: einst.kategorien, status: ['aktiv', 'ersetzt', 'ungültig'], anzahl: docs.length, einstellungen: Object.assign({ mailAbsender }, einst),
      alleKategorien: einst.kategorien.concat(sortiert(docs.map(d => d.kategorie)).filter(k => einst.kategorien.indexOf(k) < 0)),
      jahre: sortiert(docs.map(d => d.nummer.slice(0, 4))).reverse(), dokumentjahre: sortiert(docs.map(d => d.dokumentdatum.slice(0, 4))).reverse(), absender: sortiert(docs.map(d => d.absender)),
      orte: ['nur digital'].concat(sortiert(docs.map(d => d.ablageort).concat(einst.orte)).filter(o => o !== 'nur digital')), zuTun: zuTun() };
  }
  function detail(nr) {
    const d = finde(nr), x = mitTermin(d);
    ['eingangAm', 'referenznummern', 'schlagworte', 'lesbarkeit', 'volltext', 'notiz', 'aufPapier', 'nachtraege'].forEach(f => { x[f] = d[f]; });
    return Object.assign(x, { datei: '', loeschbar: true, eigenesFach: fach(nr), vonPapier: papier(d), verknuepft: d.gehoertZu.map(n => docs.find(y => y.nummer === n)).filter(Boolean).map(kurz) });
  }

  /* ---- Ändern ---- */
  const DATUM = ['frist', 'dokumentdatum', 'kuendigenBis', 'aufhebenBis'];
  const AENDERBAR = ['titel', 'absender', 'dokumentdatum', 'kategorie', 'betrag', 'zusammenfassung', 'referenznummern', 'schlagworte', 'frist', 'fristText', 'ablageort', 'status', 'notiz', 'kuendigenBis', 'verlaengerung', 'kuendigungsregel', 'aufhebenBis'];
  function aendere(d, a) {
    const w = {};
    AENDERBAR.filter(f => f in a).forEach(f => {
      const v = String(a[f] == null ? '' : a[f]).trim();
      if (v === d[f]) return;
      if (f === 'kategorie' && einst.kategorien.indexOf(v) < 0) fehler('Unbekannte Kategorie.');
      if (f === 'verlaengerung' && v && !/^([1-9]|[1-5]\d|60)$/.test(v)) fehler('Verlängerung: bitte eine Zahl von 1 bis 60 oder leer.');
      if (DATUM.indexOf(f) >= 0 && v && !/^\d{4}-\d\d-\d\d$/.test(v) && !(f === 'aufhebenBis' && v === 'immer')) fehler('Das Datum ist ungültig.');
      if (f === 'frist') w.fristErledigt = '';
      w[f] = v;
    });
    if ('fristErledigt' in a) w.fristErledigt = a.fristErledigt ? heute() : '';
    if ('gekuendigt' in a) w.gekuendigtAm = a.gekuendigt ? heute() : '';
    if ('aufPapier' in a) w.aufPapier = a.aufPapier ? heute() : '';
    if (a.lesbarkeitOk) w.lesbarkeit = 'geprüft';
    if (a.datumOk || 'frist' in w || 'dokumentdatum' in w) w.datumUnklar = [];
    return Object.assign(d, w);
  }

  function suche(f = {}) {
    const woerter = suchform(f.q).split(/\s+/).filter(Boolean), von = zahl(f.betragVon), bis = zahl(f.betragBis);
    const text = d => suchform(['nummer', 'dokumentdatum', 'kategorie', 'absender', 'titel', 'zusammenfassung', 'betrag', 'referenznummern', 'frist', 'fristText', 'schlagworte', 'ablageort', 'volltext', 'notiz'].map(x => d[x]).join(' \n '));
    const treffer = docs.filter(d => (f.alle || aktiv(d)) && (!f.kategorie || d.kategorie === f.kategorie) && (!f.jahr || d.nummer.startsWith(f.jahr)) && (!f.absender || d.absender === f.absender) &&
      (!f.ort || papier(d) === (f.ort === 'papier')) && (!f.datumVon || d.dokumentdatum >= f.datumVon) && (!f.datumBis || (d.dokumentdatum && d.dokumentdatum <= f.datumBis)) &&
      (von === null || (zahl(d.betrag) !== null && zahl(d.betrag) >= von)) && (bis === null || (zahl(d.betrag) !== null && zahl(d.betrag) <= bis)) &&
      (!f.nurFristen || (d.frist && !d.fristErledigt)) && woerter.every(w => text(d).indexOf(w) >= 0));
    const wert = { nummer: k => k.nummer, datum: k => k.dokumentdatum, frist: k => k.frist, betrag: k => zahl(k.betrag), absender: k => suchform(k.absender), titel: k => suchform(k.titel), kategorie: k => suchform(k.kategorie) };
    const feld = f.sort in wert ? f.sort : f.nurFristen ? 'frist' : 'nummer', w = wert[feld], vorn = (f.richtung || (['nummer', 'datum', 'betrag'].indexOf(feld) >= 0 ? 'ab' : 'auf')) === 'auf' ? -1 : 1;
    const leer = x => x === '' || x === null;
    const sortiere = (a, b) => { const x = w(a), y = w(b); if (leer(x) !== leer(y)) return leer(x) ? 1 : -1; if (!leer(x) && x !== y) return x < y ? vorn : -vorn; return a.nummer < b.nummer ? 1 : -1; };
    return { anzahl: treffer.length, treffer: treffer.sort(sortiere).map(d => {
      const pos = woerter.length ? suchform(d.volltext).indexOf(woerter[0]) : -1;
      return Object.assign(kurz(d), { schnipsel: pos < 0 ? '' : (pos > 40 ? '…' : '') + d.volltext.slice(Math.max(0, pos - 40), pos + 80) });
    }) };
  }

  /* ---- Vorschau: ein gezeichneter Brief ---- */
  function brief(d) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 480; c.height = 640;
    x.fillStyle = '#fff'; x.fillRect(0, 0, 480, 640);
    x.fillStyle = '#23252b'; x.font = 'bold 21px sans-serif'; x.fillText(d.absender.slice(0, 34), 40, 62);
    x.font = '15px sans-serif'; x.fillText('Erfundenes Beispiel', 40, 122); x.textAlign = 'right'; x.fillText(deutsch(d.dokumentdatum), 440, 122); x.textAlign = 'left';
    x.font = 'bold 18px sans-serif'; x.fillText(d.titel.slice(0, 40), 40, 192);
    x.fillStyle = '#c9ccd4';
    for (let n = 0; n < 11; n++) x.fillRect(40, 226 + n * 26, n % 4 === 3 ? 230 : 400 - (n * 37) % 60, 9);
    if (d.betrag) { x.fillStyle = '#23252b'; x.font = 'bold 18px sans-serif'; x.fillText('Betrag: ' + d.betrag, 40, 556); }
    return c.toDataURL('image/png');
  }

  /* ---- Auf dem Gerät speichern ---- */
  const SPEICHERN = [['Nummer', 'nummer'], ['Dokumentdatum', 'dokumentdatum'], ['Kategorie', 'kategorie'], ['Absender', 'absender'], ['Titel', 'titel'], ['Zusammenfassung', 'zusammenfassung'],
    ['Betrag', 'betrag'], ['Frist', 'frist'], ['Was ist zu tun', 'fristText'], ['Frist erledigt am', 'fristErledigt'], ['Kündigen bis', 'kuendigenBis'], ['Gekündigt am', 'gekuendigtAm'],
    ['Referenznummern', 'referenznummern'], ['Schlagworte', 'schlagworte'], ['Ablageort', 'ablageort'], ['Aufheben bis', 'aufhebenBis'], ['Status', 'status'], ['Notiz', 'notiz']];
  /* Eine Seite Text als PDF. Zeichen außerhalb von Latin-1 kennt die eingebaute Schrift nicht. */
  function textPdf(zeilen) {
    const latin = t => t.replace(/[–—]/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/[\\()]/g, '\\$&');
    const inhalt = 'BT /F1 12 Tf 60 770 Td 20 TL ' + zeilen.flatMap(z => z.match(/.{1,75}(\s|$)|.{1,75}/g) || ['']).slice(0, 34).map(z => '(' + latin(z.trim()) + ') Tj T*').join(' ') + ' ET';
    const teile = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      '<< /Length ' + inhalt.length + ' >>\nstream\n' + inhalt + '\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
    let s = '%PDF-1.4\n';
    const stellen = teile.map((t, n) => { const p = s.length; s += (n + 1) + ' 0 obj\n' + t + '\nendobj\n'; return p; }), start = s.length;
    return btoa(s + 'xref\n0 6\n0000000000 65535 f \n' + stellen.map(p => pad(p, 10) + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF');
  }
  function speichernListe(filter) {
    const l = filter && filter.nummer ? docs.filter(d => d.nummer === filter.nummer) : suche(filter).treffer.map(k => finde(k.nummer));
    if (!l.length) fehler('Dazu gibt es keine Dokumente.');
    return { teile: l.flatMap(d => [0, ...d.nachtraege.map(x => x.n)].map(n => [d.nummer, n])), kopf: SPEICHERN.map(s => s[0]), zeilen: l.map(d => SPEICHERN.map(s => d[s[1]])) };
  }
  function speichernDatei([nr, n]) {
    const d = docs.find(x => x.nummer === nr), nachtrag = d && n ? d.nachtraege.find(x => x.n === n) : null;
    if (!d || (n && !nachtrag)) return { fehlt: true };
    const name = [nr, n ? 'Nachtrag ' + n : d.kategorie, d.absender].join('_');
    if (!n && d.bild) return { name: name + '.jpg', daten: d.bild.split(',')[1] };
    return { name: name + '.pdf', daten: textPdf(['Erfundenes Beispiel aus der Probe von PaperDarko', '', nr + (n ? ', Nachtrag ' + n : ''), d.absender, deutsch(n ? nachtrag.am : d.dokumentdatum), '',
      n ? nachtrag.titel : d.titel, '', n ? '' : d.zusammenfassung, !n && d.betrag ? 'Betrag: ' + d.betrag : '']) };
  }

  /* ---- Aufnehmen ---- */
  function lege(name, base64, digital) {
    const bilder = window.PROBE_APP.bilderAus(base64);
    eingang.push({ name, digital: !!digital, bild: bilder.length ? 'data:image/jpeg;base64,' + bilder[0] : '' });
    return window.PROBE_APP.merke(bilder).then(() => true);
  }
  const geteiltesFoto = bild => { eingang.push({ name: 'Geteiltes Foto', digital: false, bild: 'data:image/jpeg;base64,' + bild }); };
  function pruefeEingang() {
    const da = eingang;
    eingang = [];
    return { belegt: false, neu: da.map(a => kurz(neu(heute(), { titel: 'Deine Aufnahme', absender: 'Probe', bild: a.bild, digital: a.digital, aufPapier: '', volltext: a.name,
      zusammenfassung: 'In der Probe liest Claude nichts. In der echten App stehen hier Absender, Betrag und Fristen aus dem Dokument.' }))) };
  }

  /* ---- Helfer: feste Beispielantworten ---- */
  const HINWEIS = ' (Beispielantwort, in der Probe ist Claude nicht angeschlossen.)';
  const NAMEN = { kategorie: 'Kategorie', aufPapier: 'Auf Papier am' };
  function helfer(auftrag) {
    const t = suchform(auftrag).trim();
    if (!t) fehler('Bitte schreib, was ich tun soll.');
    const antwort = (text, liste, vorschlag, neueKategorien) => ({ antwort: text + HINWEIS, dokumente: liste.map(kurz), vorschlag: vorschlag || [], ausgelassen: 0, neueKategorien: neueKategorien || [] });
    const plan = (d, feld, wert, zeigt) => ({ nummer: d.nummer, titel: d.titel, absender: d.absender, aenderung: { [feld]: wert }, zeilen: [{ spalte: NAMEN[feld], alt: d[feld], neu: zeigt }] });
    if (/sozialversicherung/.test(t)) {
      const l = docs.filter(d => /sozialversicherung/.test(suchform(d.schlagworte)) && d.kategorie !== 'Sozialversicherung');
      return l.length ? antwort('Diese Dokumente gehören zur Sozialversicherung.', [], l.map(d => plan(d, 'kategorie', 'Sozialversicherung', 'Sozialversicherung')), einst.kategorien.indexOf('Sozialversicherung') < 0 ? ['Sozialversicherung'] : []) : antwort('Dort liegt schon alles.', []);
    }
    if (/kuendig/.test(t)) return antwort('Diese Verträge kannst du als Nächstes kündigen.', kuendigungen().map(k => finde(k.nummer)));
    if (/papier|hake/.test(t)) {
      const l = docs.filter(d => aktiv(d) && papier(d) && !d.aufPapier);
      return antwort(l.length ? 'Bei diesen Dokumenten fehlt der Haken noch.' : 'Es sind schon alle abgehakt.', [], l.map(d => plan(d, 'aufPapier', true, heute())));
    }
    const wort = t.split(/[^a-z0-9]+/).filter(w => w.length > 4 && !/^(welche|zeige|meine|suche|alles|bitte)/.test(w)), l = docs.filter(d => wort.some(w => suchform(d.titel + d.absender + d.kategorie + d.schlagworte).indexOf(w) >= 0));
    return antwort(l.length ? 'Dazu habe ich das hier gefunden.' : 'Dazu habe ich nichts gefunden. Probier einen der Beispielsätze.', l);
  }
  function helferTu(vorschlag, neueKategorien) {
    const alt = {}, angelegt = (neueKategorien || []).filter(k => einst.kategorien.indexOf(k) < 0 && vorschlag.some(v => v.aenderung.kategorie === k));
    einst.kategorien = einst.kategorien.concat(angelegt);
    vorschlag.forEach(v => { const d = finde(v.nummer), f = Object.keys(v.aenderung)[0]; alt[v.nummer] = { [f]: d[f] }; aendere(d, v.aenderung); });
    return { anzahl: vorschlag.length, uebersprungen: 0, umbenennen: [], zurueck: { alt, kategorien: angelegt } };
  }

  /* ---- Sicherung ---- */
  const sicherung = () => ({ zeit: stand.zeit, n: stand.docs.length, hinweis: '', fehler: '', pc: tag(-3) + ' 12:05', naechste: tag(1), staende: staende.map(s => ({ id: s.id, am: s.am, zeit: s.zeit.slice(11, 16), vorher: !!s.vorher, neu: 0 })), ordner: '#',
    geloescht: weg.map(w => ({ nummer: w.doc.nummer, am: w.am, titel: w.doc.titel })) });
  const uhrzeit = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  function vergleich(id) {
    const s = staende.find(x => x.id === id) || fehler('Diesen Stand gibt es nicht mehr.'), kennt = nr => s.docs.some(d => d.nummer === nr);
    const geaendert = s.docs.map(a => { const d = docs.find(x => x.nummer === a.nummer); return d && { nummer: d.nummer, titel: d.titel, absender: d.absender, felder: FELDER.concat('notiz', 'schlagworte', 'aufPapier').filter(f => d[f] !== a[f]).join(', ') }; }).filter(x => x && x.felder);
    return { s, bericht: { am: s.zeit, spaeter: docs.filter(d => !kennt(d.nummer)).length, geloescht: weg.filter(w => kennt(w.doc.nummer)).length, nachtraege: 0, anzahlFehlend: 0, fehlend: [], anzahlGeaendert: geaendert.length, geaendert, einstellungen: s.einst !== JSON.stringify(einst) } };
  }

  /* ---- Die Aufrufe, wie sie die Oberfläche kennt ---- */
  return {
    geteiltesFoto,
    apiStart: start, apiZuTun: zuTun, apiDetail: detail, apiSuchen: suche,
    apiOrdner: () => ({ fehler: fehlerDateien, wartend: eingang.length, mailFragen }),
    apiVorschau: nr => { const d = finde(nr); return d.bild || brief(d); },
    apiSpeichern: (nr, a) => { aendere(finde(nr), a); return detail(nr); },
    apiSpeichernListe: speichernListe, apiSpeichernDateien: teile => teile.slice(0, 15).map(speichernDatei),
    apiDateinamen: () => true,
    apiAufPapier: nummern => { nummern.forEach(nr => { finde(nr).aufPapier = heute(); }); return true; },
    apiVerknuepfen: (nr, andere, an) => {
      andere = String(andere || '').trim();
      if (/^\d{1,4}$/.test(andere)) andere = nr.slice(0, 5) + pad(andere, 4);
      if (andere === nr) fehler('Ein Dokument kann nicht mit sich selbst verknüpft werden.');
      verbinde(finde(nr), finde(andere), an);
      return detail(nr);
    },
    apiPruefen: (nr, antwort) => {
      const d = finde(nr), a = docs.find(x => x.nummer === d.pruefen.split(':')[1]);
      d.pruefen = '';
      if (!a) return true;
      if (antwort !== 'nein') verbinde(d, a, true);
      if (antwort === 'doppelt') d.status = 'ungültig';
      if (antwort === 'ersetzt') a.status = 'ersetzt';
      return true;
    },
    apiTermin: (nr, art, aktion, angaben) => {
      const d = finde(nr), t = d.termine[art], s = termine(d)[art];
      if (aktion === 'eintragen' && !t) {
        if (!s) fehler('Diese Frist ist nicht mehr offen. Bitte lade die Seite neu.');
        if (!angaben.titel.trim()) fehler('Bitte einen Titel eingeben.');
        if (!angaben.datum || angaben.datum < heute()) fehler('Bitte ein Datum ab heute wählen.');
        d.termine[art] = { fuer: s.datum, datum: angaben.datum };
        window.PROBE_APP.melde('Nur zum Ausprobieren: In deinem Kalender steht jetzt nichts Neues.');
      }
      if (t && aktion === 'anpassen') d.termine[art] = { fuer: s.datum, datum: s.datum };
      if (t && aktion === 'behalten') t.behalten = s.datum || 'ohne';
      if (t && aktion === 'entfernen') delete d.termine[art];
      return detail(nr);
    },
    apiTerminPruefen: () => false,
    apiMailFrage: (id, antwort) => {
      const f = mailFragen.find(x => x.id === id) || fehler('Diese Frage ist schon beantwortet.');
      mailFragen = mailFragen.filter(x => x !== f);
      if (antwort === 'immer') mailAbsender = mailAbsender.concat(f.von.replace(/.*<(.*)>/, '$1'));
      return { absender: mailAbsender, anzahl: 1 };
    },
    apiFehlerErneut: id => { const n = fehlerDateien.length; fehlerDateien = fehlerDateien.filter(f => id && f.id !== id); return n - fehlerDateien.length; },
    apiJetztPruefen: pruefeEingang,
    apiHochladen: (name, typ, base64, digital) => lege(name, base64, digital),
    apiNachtragen: (nr, name, typ, base64) => {
      const d = finde(nr), n = Math.max(0, ...d.nachtraege.map(x => x.n)) + 1;
      if (d.nachtraege.length >= 20) fehler('Mehr als 20 Nachträge gehen nicht. Bitte nimm das Blatt als eigenes Dokument auf und verbinde beide.');
      return window.PROBE_APP.merke(window.PROBE_APP.bilderAus(base64)).then(() => { d.nachtraege.push({ n, id: 'beispiel', am: heute(), titel: '' }); return { n, detail: detail(nr) }; });
    },
    apiNachtragLesen: (nr, n) => { Object.assign(finde(nr).nachtraege.find(x => x.n === n) || fehler('Diesen Nachtrag gibt es nicht mehr.'), { titel: 'Dein Nachtrag (in der Probe nicht gelesen)', gelesen: true, schlecht: false }); return detail(nr); },
    apiNachtragVorschlag: nr => detail(nr),
    apiNachtragWeg: (nr, n, wohin) => {
      const d = finde(nr), x = d.nachtraege.find(y => y.n === n) || fehler('Diesen Nachtrag gibt es nicht mehr.');
      d.nachtraege = d.nachtraege.filter(y => y !== x);
      if (wohin === 'eigene') eingang.push({ name: x.titel, digital: !papier(d), bild: '' });
      return detail(nr);
    },
    apiLoeschen: (nr, termineWeg) => {
      const d = finde(nr);
      if (termineWeg) d.termine = {};
      docs = docs.filter(x => x !== d);
      weg.unshift({ doc: d, am: heute() });
      return { hinweis: '' };
    },
    apiLoeschenZurueck: nr => {
      const w = weg.find(x => x.doc.nummer === nr) || fehler('Das Zurückholen klappt nicht.');
      weg = weg.filter(x => x !== w);
      docs = docs.concat(w.doc).sort((a, b) => (a.nummer < b.nummer ? -1 : 1));
      return detail(nr);
    },
    apiExport: (jahr, kategorien) => {
      const n = docs.filter(d => aktiv(d) && d.dokumentdatum.startsWith(jahr) && (!kategorien.length || kategorien.indexOf(d.kategorie) >= 0)).length;
      if (!n) fehler('Für ' + jahr + ' gibt es mit dieser Auswahl keine Dokumente.');
      return { url: '#', name: 'Belege ' + jahr + ' (Beispiel)', anzahl: n };
    },
    apiHelfer: helfer, apiHelferAusfuehren: helferTu,
    apiHelferZurueck: z => {
      Object.keys(z.alt).forEach(nr => Object.assign(finde(nr), z.alt[nr]));
      einst.kategorien = einst.kategorien.filter(k => z.kategorien.indexOf(k) < 0 || docs.some(d => d.kategorie === k));
      return { anzahl: Object.keys(z.alt).length, uebersprungen: 0, umbenennen: [] };
    },
    apiStil: s => { ['stil', 'tiere', 'bewegung'].forEach(k => { einst[k] = s[k]; }); merkeAussehen(); return { stil: einst.stil, tiere: einst.tiere, bewegung: einst.bewegung }; },
    apiEinstellungen: (n, umbenannt) => {
      const kategorien = (n.kategorien || []).map(k => k.trim()).filter(Boolean);
      if (!kategorien.length) fehler('Mindestens eine Kategorie muss bleiben.');
      if (new Set(kategorien.map(k => k.toLowerCase())).size !== kategorien.length) fehler('Eine Kategorie kommt doppelt vor.');
      ['intervall', 'nachtVon', 'nachtBis', 'mailStunde', 'erinnerungTage', 'kuendigungTage', 'fachGroesse', 'schrift'].forEach(k => { einst[k] = Number(n[k]); });
      ['nachtpause', 'mail', 'kiste', 'mailAlsPdf', 'gruendlich', 'design'].forEach(k => { einst[k] = n[k]; });
      einst.kategorien = kategorien;
      einst.orte = n.orte.map(o => o.trim()).filter(Boolean);
      mailAbsender = n.mailAbsender.map(o => o.trim()).filter(Boolean);
      docs.forEach(d => { d.kategorie = (umbenannt || {})[d.kategorie] || d.kategorie; });
      merkeAussehen();
      return start();
    },
    apiVerbrauch: () => ({ seit: tag(-60), laufzeit: { auto: 12.4, hand: 1, laeufe: 20, limit: 90 }, mails: { uebrig: 94, limit: 100 },
      dokumente: { heute: docs.filter(d => d.eingangAm.startsWith(heute())).length, monat: docs.filter(d => d.eingangAm.startsWith(heute().slice(0, 7))).length, alle: docs.length }, kosten: { heute: 0.01, monat: 0.06 }, konto: null }),
    apiSicherung: sicherung,
    apiSichern: () => { stand = abbild(heute()); stand.zeit = heute() + ' ' + uhrzeit(); return sicherung(); },
    apiSicherungVergleich: id => vergleich(id).bericht,
    apiSicherungZurueckholen: (id, was) => {
      const { s, bericht } = vergleich(id);
      abbild(heute(), uhrzeit());
      if (was.geaendert) bericht.geaendert.forEach(g => Object.assign(finde(g.nummer), kopie(s.docs.find(d => d.nummer === g.nummer))));
      if (was.einstellungen) { Object.assign(einst, JSON.parse(s.einst)); merkeAussehen(); }
      return { fehlend: 0, geaendert: was.geaendert ? bericht.anzahlGeaendert : 0, einstellungen: !!was.einstellungen };
    },
    apiDateienPruefen: () => ({ verknuepft: 0, anzahlFehlt: 0, fehlen: [] }),
    apiSucheMerken: (name, filter) => {
      name = String(name || '').trim().slice(0, 30) || fehler('Bitte einen Namen eingeben.');
      const f = {};
      Object.keys(filter).forEach(k => { if (filter[k]) f[k] = filter[k]; });
      return (suchen = suchen.filter(s => s.name !== name).concat({ name, filter: f }));
    },
    apiSucheLoeschen: name => (suchen = suchen.filter(s => s.name !== name)),
  };
})();
