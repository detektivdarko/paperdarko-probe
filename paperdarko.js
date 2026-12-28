  var zustand = { q:'', kategorie:'', jahr:'', alle:false, nurFristen:false, datumVon:'', datumBis:'', betragVon:'', betragBis:'', absender:'', ort:'', sort:'', richtung:'' };
  var meta = null, suchTimer = null, suchZaehler = 0, zuTunZaehler = 0, seite = 'start';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function $(id) { return document.getElementById(id); }
  function alle(sel, f) { Array.prototype.forEach.call(document.querySelectorAll(sel), f); }
  function text(e) { return e && e.message ? e.message : String(e); }
  function datumDe(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? m[3] + '.' + m[2] + '.' + m[1] : (iso || '');
  }
  var offeneRufe = 0;
  /** ruf('apiX', [argumente], ok, fehler) */
  function ruf(name, args, ok, fehler) {
    var fertig = function(f, gut) { return function(x) { $('laedt').hidden = --offeneRufe < 1; f(x); if (gut) gleicheAb(name); }; };
    offeneRufe++;
    $('laedt').hidden = false;
    var r = google.script.run.withSuccessHandler(fertig(ok, true)).withFailureHandler(fertig(fehler || zeigeFehler));
    r[name].apply(r, args);
  }
  var LADEBALKEN = '<span class="lade" aria-hidden="true"><i class="lb"></i></span>';
  /** Text mit Ladebalken darunter. Mit anteil (0 bis 1) zeigt der Balken, wie weit es ist, sonst läuft er durch. */
  function zeigeLaden(el, t, anteil) {
    el.textContent = t;
    el.insertAdjacentHTML('beforeend', LADEBALKEN);
    if (anteil === undefined) return;
    el.lastChild.className = 'lade mit';
    el.lastChild.firstChild.style.width = anteil * 100 + '%';
  }
  /** Endet der Text auf „ …“, läuft noch etwas: Dann kommt der Ladebalken dazu. */
  function melde(el, t, istFehler) {
    el.className = 'meldung' + (istFehler ? ' fehler' : '');
    if (!istFehler && / …$/.test(t)) zeigeLaden(el, t); else el.textContent = t;
  }
  function zeigeFehler(e) {
    $('info').innerHTML = '<span class="fehler">Fehler: ' + esc(text(e)) + '</span>';
  }
  function optionen(werte, aktuell) {
    return werte.map(function(w) { return '<option' + (w === aktuell ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('');
  }

  // ---- Start, Design, Seiten ----
  var dunkelWunsch = window.matchMedia('(prefers-color-scheme: dark)');
  /** Nächste Wechsel zwischen Tag und Nacht. Gerechnet für die Mitte Deutschlands. */
  function sonnenstand(jetzt) {
    var breite = 51.2, laenge = 10.4, grad = Math.PI / 180, tag = Math.floor(jetzt / 864e5) - 10957, wechsel = [];
    [tag - 1, tag, tag + 1].forEach(function(n) { // Tage seit dem 1.1.2000, 12 Uhr UTC
      var t = n - laenge / 360, m = (357.5291 + 0.98560028 * t) * grad;
      var l = m + (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 282.9372) * grad;
      var mittag = t + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * l);
      var d = Math.asin(Math.sin(l) * Math.sin(23.4397 * grad));
      var halb = Math.acos((Math.sin(-0.833 * grad) - Math.sin(breite * grad) * Math.sin(d)) / (Math.cos(breite * grad) * Math.cos(d))) / grad / 360;
      wechsel.push({ um: (mittag - halb + 10957.5) * 864e5, hell: true }, { um: (mittag + halb + 10957.5) * 864e5, hell: false });
    });
    var naechster = wechsel.filter(function(w) { return w.um > jetzt; })[0];
    return { nacht: naechster.hell, bis: naechster.um };
  }

  // Von Hand umgeschaltet: { dunkel, bis }, gilt bis zum nächsten Sonnenauf- oder -untergang
  var ansicht = null;
  try { ansicht = JSON.parse(localStorage.getItem('papierkramAnsicht')); } catch (e) { /* dann nur bis zum Schließen */ }
  function merkeAnsicht(a) {
    ansicht = a;
    try { if (a) localStorage.setItem('papierkramAnsicht', JSON.stringify(a)); else localStorage.removeItem('papierkramAnsicht'); } catch (e) { /* nicht schlimm */ }
  }

  // ---- Stile: Pixel und fünf weitere ----
  // [Schlüssel, Name, Tier, Schrift bei Google Fonts, Farben für die Auswahl: Himmel, vorne, Sonne]
  var STILE = [
    ['pixel', 'Pixel', 'Katze', '', '#d9e2f8', '#c2b0d8', '#ffc878'],
    ['fokus', 'Fokus', 'Fuchs', 'Geist:wght@400..700', '#fafafb', '#d3d5dc', '#d9431e'],
    ['register', 'Register', 'Eichhörnchen', 'Instrument+Sans:wght@400..700', '#d5e5f6', '#8ccba0', '#ffd35c'],
    ['kacheln', 'Kacheln', 'Elefant', 'Rubik:wght@400..700', '#fff0ea', '#ffb59f', '#c9b6ff'],
    ['milchglas', 'Milchglas', 'Wal', 'Manrope:wght@400..700', '#cfe9e2', '#2f8a9a', '#ffd9b8'],
    ['plakat', 'Plakat', 'Krokodil', 'Archivo:wght@400..900', '#fff3b8', '#ff9a3d', '#ff4b33']
  ];
  var BILDER = {
    fokus: { gestirn: '<circle class="so" cx="300" cy="66" r="17"/><path class="mo" d="M306 48a19 19 0 1 0 12 30a16 16 0 0 1-12-30z"/>',
      land: '<path class="l1" d="M0 118L52 74 84 100 146 48 198 98 236 72 300 120 342 92 390 124V215H0z"/><path class="l2" d="M0 158L70 112 118 146 190 96 262 150 318 118 390 162V215H0z"/><path class="l3" d="M0 196L90 168 170 188 262 156 390 192V215H0z"/><g fill="none" stroke="var(--l4)" stroke-width="1.3"><path d="M0 118L52 74 84 100 146 48 198 98 236 72 300 120 342 92 390 124M0 158L70 112 118 146 190 96 262 150 318 118 390 162M0 196L90 168 170 188 262 156 390 192"/><path d="M146 48L138 72 150 82 144 100M190 96L182 116 194 128M52 74L48 90"/></g>',
      tier: '<g class="wach"><g class="w"><path fill="#e2572f" d="M70 87Q106 92 106 62Q106 46 94 38Q93 58 80 66Q70 73 70 87z"/><path fill="#fff" d="M106 62Q106 46 94 38Q94 50 90 57Q98 55 106 62z"/></g><path fill="#c9451f" d="M43 54Q31 72 36 88H76Q81 72 69 54z"/><path fill="#fff" d="M48 58Q56 84 64 58z"/><path fill="#e2572f" d="M37 10L49 27H63L75 10L80 38Q75 53 56 63Q37 53 32 38z"/><path fill="#5b1d0c" d="M40 18L46 28 38 33zM72 18L66 28 74 33z"/><path fill="#fff" d="M32 38Q46 39 56 63Q37 54 32 38zM80 38Q66 39 56 63Q75 54 80 38z"/><g class="lid" style="transform-origin:56px 41px"><circle cx="46" cy="41" r="2.6" fill="#111"/><circle cx="66" cy="41" r="2.6" fill="#111"/></g><circle cx="56" cy="60" r="3.6" fill="#111"/></g><g class="schlaf"><g class="atem"><path fill="#c9451f" d="M22 88Q14 58 46 46Q88 34 106 62Q114 88 98 88z"/></g><g transform="translate(-4 34) rotate(-9 40 40) scale(.8)"><path fill="#e2572f" d="M37 10L49 27H63L75 10L80 38Q75 53 56 63Q37 53 32 38z"/><path fill="#5b1d0c" d="M40 18L46 28 38 33zM72 18L66 28 74 33z"/><path fill="#fff" d="M32 38Q46 39 56 63Q37 54 32 38zM80 38Q66 39 56 63Q75 54 80 38z"/><g class="zu1" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round"><path d="M41 40q5 5 10 1M61 41q5 4 10-1"/></g><g class="auf1"><circle cx="46" cy="41" r="2.6" fill="#111"/><circle cx="66" cy="41" r="2.6" fill="#111"/></g><circle cx="56" cy="60" r="3.6" fill="#111"/></g><g class="w2"><path fill="#e2572f" d="M107 62Q117 90 84 90H56Q46 84 56 78Q84 80 94 60z"/><path fill="#fff" d="M70 90H56Q46 84 56 78Q63 79 69 78.500Q65 84 70 90z"/></g><g class="zz" fill="none" stroke="var(--mo)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M56 34h6l-6 7h6"/><path d="M66 20h8l-8 9h8"/><path d="M79 3h10l-10 11h10"/></g></g>' },
    register: { gestirn: '<circle class="so" cx="308" cy="72" r="24"/><circle class="mo" cx="308" cy="72" r="19"/>',
      land: '<path class="l1" d="M0 130Q70 70 150 112T300 96T390 120V215H0z"/><path class="l4" d="M250 92l15.84 27.28h-8.8l11.440000000000001 16.72h-36.96l11.440000000000001-16.72h-8.8z"/><path class="l4" d="M285 82l21.599999999999998 37.2h-12l15.600000000000001 22.8h-50.4l15.600000000000001-22.8h-12z"/><path class="l4" d="M326 92l17.28 29.759999999999998h-9.600000000000001l12.48 18.240000000000002h-40.32l12.48-18.240000000000002h-9.600000000000001z"/><path class="l2" d="M0 160Q90 112 190 146T390 128V215H0z"/><path class="l4" d="M352 104l23.759999999999998 40.92h-13.200000000000001l17.16 25.080000000000002h-55.44l17.16-25.080000000000002h-13.200000000000001z"/><path class="l3" d="M0 204Q110 170 220 190T390 176V215H0z"/><rect x="219" y="160" width="13" height="38" rx="2" fill="#7a4a2c"/><path class="l5" d="M225 66l23 35h-12l20 32h-13l27 41q-45 9-90 0l27-41h-13l20-32h-12z"/><g class="nl"><circle cx="150" cy="160" r="2.5"/><circle cx="300" cy="150" r="2.5"/><circle cx="330" cy="182" r="2.5"/><circle cx="188" cy="176" r="2.5"/></g>',
      tier: '<g class="wach"><g class="w"><path fill="#a4481f" d="M64 87Q112 88 108 46Q104 10 76 16Q60 22 68 36Q86 36 80 54Q76 66 62 72z"/><path fill="#c9693a" d="M74 80Q100 76 97 46Q94 24 78 25Q92 38 90 56Q87 70 74 80z"/></g><ellipse cx="55" cy="68" rx="19" ry="20" fill="#bf5a2b"/><ellipse cx="47" cy="70" rx="10" ry="15" fill="#ffe7cc"/><path fill="#bf5a2b" d="M40 25L43 8 53 23z"/><path fill="#bf5a2b" d="M58 40Q58 22 42 22Q29 23 23 39Q22 46 33 49Q56 53 58 40z"/><path fill="#ffe7cc" d="M23 40Q30 38 38 46Q28 49 24 45z"/><circle cx="23.5" cy="40" r="2.8" fill="#3a1708"/><g class="lid" style="transform-origin:37px 35px"><circle cx="37" cy="35" r="3" fill="#111"/></g><rect x="18" y="55" width="22" height="19" rx="2" fill="#fff" stroke="#14263c" stroke-width="1.6"/><path d="M22 61h14M22 66h9" stroke="#1c5bb0" stroke-width="2"/><path d="M54 62Q46 60 39 65" stroke="#8f3d18" stroke-width="7" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="86" rx="13" ry="4" fill="#8f3d18"/></g><g class="schlaf"><g class="atem"><ellipse cx="68" cy="73" rx="29" ry="16" fill="#a04a22"/></g><path fill="#bf5a2b" d="M42 62L47 47 54 62z"/><path fill="#bf5a2b" d="M57 74Q57 58 42 58Q30 59 23 74Q21 84 34 88H50Q57 84 57 74z"/><path fill="#ffe7cc" d="M23 75Q31 72 38 80Q34 87 28 86Q21 82 23 75z"/><circle cx="23.5" cy="76" r="2.8" fill="#3a1708"/><path class="zu1" d="M34 71q4 4 8 0" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round"/><circle class="auf1" cx="38" cy="71" r="2.8" fill="#111"/><g class="w2"><path fill="#a4481f" d="M54 88H92Q114 84 109 62Q102 42 76 43Q54 45 50 60Q66 55 76 64Q84 74 54 88z"/><path fill="#c9693a" d="M72 85Q100 82 98 64Q92 51 76 51Q68 52 63 55Q80 56 85 66Q87 77 72 85z"/></g><g class="zz" fill="none" stroke="var(--mo)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M22 48h6l-6 7h6"/><path d="M12 32h8l-8 9h8"/><path d="M0 13h10l-10 11h10"/></g></g>' },
    kacheln: { gestirn: '<circle class="so" cx="286" cy="88" r="42"/><circle class="mo" cx="286" cy="84" r="30"/>',
      land: '<circle class="l1" cx="70" cy="190" r="92"/><circle class="l1" cx="352" cy="196" r="84"/><circle class="l2" cx="206" cy="232" r="96"/><circle class="l4" cx="330" cy="246" r="86"/><path class="l3" d="M0 194Q100 168 200 192T390 190V215H0z"/><g class="nl"><circle cx="200" cy="76" r="4"/><circle cx="350" cy="58" r="4"/><circle cx="232" cy="40" r="3"/></g>',
      tier: '<g class="wach"><path d="M108 48q8 6 5 18" stroke="#8b74d6" stroke-width="4" stroke-linecap="round" fill="none"/><rect x="52" y="60" width="17" height="28" rx="7" fill="#8b74d6"/><rect x="88" y="60" width="17" height="28" rx="7" fill="#8b74d6"/><ellipse cx="78" cy="48" rx="34" ry="28" fill="#a994ee"/><rect x="60" y="60" width="17" height="28" rx="7" fill="#a994ee"/><rect x="94" y="58" width="17" height="30" rx="7" fill="#a994ee"/><g class="w"><path d="M29 46Q14 52 16 74" stroke="#a994ee" stroke-width="12" stroke-linecap="round" fill="none"/></g><circle cx="42" cy="38" r="22" fill="#a994ee"/><ellipse cx="58" cy="37" rx="15" ry="19" fill="#8b74d6"/><ellipse cx="59" cy="38" rx="9" ry="13" fill="#ffb3b8"/><g class="lid" style="transform-origin:34px 34px"><circle cx="34" cy="34" r="3.2" fill="#111"/></g><path d="M32 54q-5 7-11 5" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="40" cy="45" r="4" fill="#ffb3b8" opacity=".8"/></g><g class="schlaf"><g class="atem"><ellipse cx="78" cy="68" rx="35" ry="26" fill="#a994ee"/><rect x="40" y="64" width="74" height="24" rx="12" fill="#a994ee"/></g><rect x="86" y="76" width="30" height="12" rx="6" fill="#8b74d6"/><path d="M31 74Q30 83 18 83H9Q2 83 4 77" stroke="#a994ee" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/><ellipse cx="46" cy="67" rx="23" ry="21" fill="#a994ee"/><rect x="48" y="78" width="28" height="10" rx="5" fill="#8b74d6"/><path d="M37 80q-5 4-10 1" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/><path class="zu1" d="M32 66q4 4 8 0" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><circle class="auf1" cx="36" cy="66" r="3.2" fill="#111"/><circle cx="42" cy="75" r="4" fill="#ffb3b8" opacity=".8"/><g class="w2"><ellipse cx="63" cy="64" rx="15" ry="18" fill="#8b74d6"/><ellipse cx="64" cy="65" rx="9" ry="12" fill="#ffb3b8"/></g><g transform="translate(44 1)"><g class="zz" fill="none" stroke="var(--mo)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M0 34h6l-6 7h6"/><path d="M10 20h8l-8 9h8"/><path d="M23 3h10l-10 11h10"/></g></g></g>' },
    milchglas: { gestirn: '<circle class="so" cx="292" cy="96" r="26"/><circle class="mo" cx="292" cy="90" r="20"/>',
      land: '<path class="l1" d="M0 138Q60 86 130 120T262 118Q330 78 390 116V215H0z"/><path class="l2" d="M120 215Q190 150 235 132T300 136T390 126V215z"/><path class="l4" d="M0 150H390V215H0z" opacity=".8"/><path class="l3" d="M0 192q24-9 48 0t48 0 48 0 48 0 48 0 48 0 48 0 54 0V215H0z"/>',
      tier: '<g class="w" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"><path d="M46 24V8M46 12Q44 2 34 6M46 12Q48 2 58 6"/></g><path fill="#175a72" d="M94 50Q102 40 98 26Q108 28 110 37Q113 28 122 28Q120 44 107 50Q101 66 84 74z"/><path fill="#1f6f8b" d="M8 56Q8 28 44 28Q72 28 94 50Q100 58 106 48Q104 80 60 82Q8 84 8 56z"/><path fill="#d8f0f0" d="M9 62Q34 70 66 66Q62 80 44 82Q12 80 9 62z"/><path d="M20 67q2 7 9 11M32 69q2 6 8 11M45 69q0 6 5 11" stroke="#8cc3cb" stroke-width="1.8" fill="none"/><g class="wach"><g class="lid" style="transform-origin:27px 53px"><circle cx="27" cy="53" r="3" fill="#111"/></g></g><g class="schlaf"><path class="zu1" d="M22 52q5 5 10 0" fill="none" stroke="#0a2530" stroke-width="2.4" stroke-linecap="round"/><circle class="auf1" cx="27" cy="53" r="3" fill="#111"/><g transform="translate(60 -18)"><g class="zz" fill="none" stroke="var(--mo)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M0 34h6l-6 7h6"/><path d="M10 20h8l-8 9h8"/><path d="M23 3h10l-10 11h10"/></g></g></g><path fill="#134c61" d="M52 62Q64 62 70 76Q56 78 52 62z"/><path fill="var(--l3)" d="M-4 84q12-9 24 0t24 0 24 0 24 0 24 0 14 0V96H-4z"/>',
      mitte: '<g fill="var(--so)" opacity=".55"><rect x="266" y="158" width="52" height="3" rx="1.5"/><rect x="276" y="168" width="34" height="3" rx="1.5"/></g>' },
    plakat: { gestirn: '<path class="so" d="M286 40l9 15 15-9 1 17 17 2-9 15 14 11-16 8 3 17-17-3-7 16-12-12-15 9-1-17-17-3 9-15-13-11 16-7-4-17 17 4z"/><circle class="mo" cx="286" cy="84" r="26"/>',
      land: '<path class="l1" d="M138 190L206 88 274 190z"/><path class="l1" d="M236 194L302 112 368 194z"/><path d="M206 88L222 190M302 112L316 192" fill="none" stroke="#111" stroke-width="3"/><path d="M354 196q6-46 2-92" fill="none" stroke="#111" stroke-width="7"/><path class="l2" d="M356 104q-10-20-34-10q14 0 14 6q-14 2-16 18q18-14 36-14q18 0 36 14q-2-16-16-18q0-6 14-6q-24-10-34 10z"/><path d="M158 196q6-31 2-62" fill="none" stroke="#111" stroke-width="7"/><path class="l2" d="M160 134q-10-20-34-10q14 0 14 6q-14 2-16 18q18-14 36-14q18 0 36 14q-2-16-16-18q0-6 14-6q-24-10-34 10z"/><path class="l3" d="M-9 192H399V225H-9z"/><g class="nl"><rect x="200" y="56" width="6" height="6"/><rect x="346" y="60" width="6" height="6"/><rect x="236" y="70" width="5" height="5"/></g>',
      tier: '<path fill="#2f9e5b" d="M2 86L26 60H72V84H40z"/><path fill="#ffd426" d="M26 60l6-10 6 10zM40 60l6-10 6 10zM54 60l6-10 6 10z"/><rect x="34" y="76" width="11" height="12" fill="#2f9e5b"/><rect x="60" y="76" width="11" height="12" fill="#2f9e5b"/><path fill="#2f9e5b" d="M66 66H116V76L104 82H66z"/><path fill="#fff" d="M80 67l4-8 4 8zM94 67l4-8 4 8z"/><g class="w"><path fill="#2f9e5b" d="M66 66V50L74 40H86L92 50 118 54V64z"/><path fill="#fff" d="M87 64.500l4 7 4-7zM101 64l4 7 4-7z"/><g class="wach"><circle cx="81" cy="48" r="5.5" fill="#fff"/><circle cx="82.5" cy="48" r="1.6" fill="#111"/></g><g class="schlaf"><circle cx="81" cy="48" r="5.5" fill="#23804a"/><path d="M76 49q5 4 10 0" fill="none"/><g class="auf1"><circle cx="81" cy="48" r="5.5" fill="#fff"/><circle cx="82.5" cy="48" r="1.6" fill="#111"/></g></g><circle cx="111" cy="57" r=".8" fill="#111"/></g><g class="schlaf"><g transform="translate(84 -6)"><g class="zz" fill="none" stroke="var(--mo)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M0 34h6l-6 7h6"/><path d="M10 20h8l-8 9h8"/><path d="M23 3h10l-10 11h10"/></g></g></g>' }
  };
  // Ausschnitt mit dem Kopf für den Helfer-Knopf: am Tag und schlafend
  var KOEPFE = { fokus: ['26 6 60 60', '10 36 58 58'], register: ['13 2 52 52', '12 40 54 54'], kacheln: ['11 12 64 64', '16 36 62 62'], milchglas: ['2 20 68 68', '2 20 68 68'], plakat: ['54 24 72 72', '54 24 72 72'] };
  var STIL_START = { stil: 'pixel', tiere: true, bewegung: true };
  var ruhigWunsch = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Auf dem Gerät gemerkt, damit beim Öffnen gleich der richtige Stil da ist
  var stilWahl = Object.assign({}, STIL_START);
  try { Object.assign(stilWahl, JSON.parse(localStorage.getItem('papierkramStil'))); } catch (e) { /* dann Pixel, bis die Einstellungen da sind */ }

  function zeigeStil(neu) {
    if (neu) {
      Object.keys(STIL_START).forEach(function(k) { stilWahl[k] = neu[k] === undefined ? STIL_START[k] : neu[k]; });
      try { localStorage.setItem('papierkramStil', JSON.stringify(stilWahl)); } catch (e) { /* nicht schlimm */ }
    }
    var s = STILE.filter(function(x) { return x[0] === stilWahl.stil; })[0] || STILE[0], n = s[0], html = document.documentElement;
    html.toggleAttribute('data-ruhig', !stilWahl.bewegung || ruhigWunsch.matches);
    $('tier').hidden = $('helferTier').hidden = !stilWahl.tiere;
    $('helferKnopf').classList.toggle('mittier', stilWahl.tiere);
    if (html.getAttribute('data-stil') === n) return;
    html.setAttribute('data-stil', n);
    $('stilPixel').disabled = n !== 'pixel';
    $('stilNeu').disabled = n === 'pixel';
    $('land').hidden = $('marke').hidden = n === 'pixel';
    var kopf = document.querySelector('#helferKnopf .hkopf');
    $('land').innerHTML = $('tier').innerHTML = $('helferTier').innerHTML = kopf.innerHTML = '';
    if (n === 'pixel') return;
    // Das Bild wird nach beiden Seiten gespiegelt, so passt es auf jede Breite
    var b = BILDER[n], stuecke = '';
    for (var k = -4; k <= 4; k++) stuecke += '<use href="#landstueck" transform="' + (k % 2 ? 'translate(' + (k + 1) * 390 + ' 0) scale(-1 1)' : 'translate(' + k * 390 + ' 0)') + '"/>';
    $('land').innerHTML = '<svg viewBox="-1560 0 3510 215"><defs><clipPath id="landrand"><path d="M-.2 0H390.2V215H-.2z"/></clipPath><g id="landstueck" clip-path="url(#landrand)">' + b.land + '</g></defs>' + b.gestirn + stuecke + (b.mitte || '') + '</svg>';
    $('tier').innerHTML = '<svg viewBox="0 0 120 90">' + b.tier + '</svg>';
    $('helferTier').innerHTML = '<svg class="htag" viewBox="0 0 120 90">' + b.tier + '</svg>';
    kopf.innerHTML = '<svg class="htag" viewBox="' + KOEPFE[n][0] + '">' + b.tier + '</svg><svg class="hnacht" viewBox="' + KOEPFE[n][1] + '">' + b.tier + '</svg>';
    zeigeMarke();
  }
  function bewegt() { return !document.documentElement.hasAttribute('data-ruhig'); }

  /** Rückt die Markierung unter den offenen Reiter */
  function zeigeMarke() {
    var b = document.querySelector('nav button.an');
    if (!b || $('marke').hidden) return;
    $('marke').style.setProperty('--mx', b.offsetLeft + 'px');
    $('marke').style.setProperty('--mw', b.offsetWidth + 'px');
  }
  if (window.ResizeObserver) new ResizeObserver(zeigeMarke).observe(document.querySelector('nav'));
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', zeigeMarke);
  if (ruhigWunsch.addEventListener) ruhigWunsch.addEventListener('change', function() { zeigeStil(); });

  // Das Tier freut sich, wenn etwas geklappt hat
  var frohTimer = null;
  function froh() {
    if (!bewegt()) return;
    var tiere = [$('tier'), $('helferTier')];
    tiere.forEach(function(t) { t.classList.remove('froh'); void t.offsetWidth; t.classList.add('froh'); });
    clearTimeout(frohTimer);
    frohTimer = setTimeout(function() { tiere.forEach(function(t) { t.classList.remove('froh'); }); }, 1300);
  }

  // ---- Helfer: Auftrag in eigenen Worten ----
  var helferVerlauf = [], helferLaeuft = false;
  var HELFER_BEISPIELE = ['Lege alles zur Sozialversicherung in eine eigene Kategorie', 'Welche Verträge kann ich bald kündigen?', 'Hake alle Nummern auf dem Papier ab'];
  /** Für das Tier: "denkt", "fertig" oder nichts */
  function helferLage(l) { document.documentElement.toggleAttribute('data-helfer', !!l); if (l) document.documentElement.setAttribute('data-helfer', l); }
  function oeffneHelfer() {
    if (!meta) return;
    $('helfer').hidden = false;
    froh();
    // Am Handy würde die Tastatur sonst gleich die Beispiele verdecken
    (window.matchMedia('(pointer: coarse)').matches ? document.querySelector('#helfer .box') : $('hText')).focus();
  }
  function helferZu() { $('helfer').hidden = true; if (!helferLaeuft) helferLage(''); $('helferKnopf').focus(); }
  $('tier').onclick = $('helferKnopf').onclick = oeffneHelfer;
  $('hZu').onclick = helferZu;
  $('helfer').onclick = function(ev) { if (ev.target === this) helferZu(); };
  document.addEventListener('keydown', function(ev) { if (ev.key === 'Escape' && !$('helfer').hidden) helferZu(); });
  $('hBeispiele').innerHTML = HELFER_BEISPIELE.map(function(b) { return '<button class="chip">' + esc(b) + '</button>'; }).join('');
  $('hBeispiele').onclick = function(ev) { if (ev.target.closest('.chip')) { $('hText').value = ev.target.textContent; $('hText').focus(); } };
  $('hText').onkeydown = function(ev) { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); helferLos(); } };
  $('hLos').onclick = helferLos;

  function helferEintrag(klasse, html) {
    var e = document.createElement('div');
    e.className = klasse;
    e.innerHTML = html;
    $('hVerlauf').append(e);
    return e;
  }
  /** Immer nur eins auf einmal: kein neuer Auftrag, solange gesucht, geändert oder rückgängig gemacht wird */
  function helferSperre(an) { helferLaeuft = an; $('hLos').disabled = an; }
  function helferLos() {
    var frage = $('hText').value.trim();
    if (!frage || helferLaeuft) return;
    helferSperre(true);
    $('hBeispiele').hidden = true;
    $('hText').value = '';
    // Ein älterer Vorschlag passt danach vielleicht nicht mehr
    alle('#hVerlauf [data-hja]', function(b) { b.closest('.knoepfe').remove(); });
    helferEintrag('frage', esc(frage));
    var e = helferEintrag('antwort', '<span class="meta">Ich sehe im Register nach …</span>');
    e.scrollIntoView({ block: 'nearest' });
    helferLage('denkt');
    ruf('apiHelfer', [frage, helferVerlauf], function(a) {
      helferSperre(false);
      helferLage('fertig');
      froh();
      helferVerlauf.push({ frage: frage, antwort: a.antwort + (a.vorschlag.length ? ' [Vorgeschlagen für: ' + a.vorschlag.map(function(v) { return v.nummer; }).join(', ') + ']' : '') +
        (a.dokumente.length ? ' [Gezeigt: ' + a.dokumente.map(function(d) { return d.nummer; }).join(', ') + ']' : '') });
      helferAntwort(e, a);
    }, function(err) {
      helferSperre(false);
      helferLage('');
      $('hText').value = $('hText').value || frage;
      e.innerHTML = '<span class="fehler">' + esc(text(err)) + '</span>';
    });
  }

  /** "Frist: 1, Kategorie: 98", Seltenes zuerst: So fällt eine Änderung auf, die nicht zum Auftrag passt */
  function helferArten(vorschlag) {
    var je = {};
    vorschlag.forEach(function(v) { v.zeilen.forEach(function(z) {
      var art = z.spalte === 'Kategorie' || z.spalte === 'Status' ? z.spalte + ' → ' + z.neu : z.spalte;
      je[art] = (je[art] || 0) + 1;
    }); });
    return Object.keys(je).sort(function(x, y) { return je[x] - je[y]; }).map(function(k) { return esc(k) + ': ' + je[k]; }).join('<br>');
  }
  function helferAntwort(e, a) {
    var n = a.vorschlag.length;
    var html = '<div>' + esc(a.antwort) + '</div>';
    if (a.dokumente.length) html += a.dokumente.map(function(d) { return '<div class="reihe">' + auf(d) + '</div>'; }).join('');
    if (a.neueKategorien.length) html += '<p class="meta">Neue Kategorie: ' + a.neueKategorien.map(esc).join(', ') + '</p>';
    if (a.ausgelassen) html += '<p class="meta">' + a.ausgelassen + (a.ausgelassen === 1 ? ' Vorschlag war' : ' Vorschläge waren') + ' ungültig.</p>';
    if (n) {
      html += '<details open><summary>' + n + (n === 1 ? ' Dokument' : ' Dokumente') + ' ändern</summary><p class="meta" data-harten>' + helferArten(a.vorschlag) + '</p>' + a.vorschlag.map(function(v, k) {
        return '<label class="reihe" style="margin:0"><input type="checkbox" checked data-hnr="' + k + '"><span class="text"><span class="nr">' + esc(v.nummer) + '</span> ' + esc(v.titel) +
          (v.absender ? '<div class="meta">' + esc(v.absender) + '</div>' : '') + v.zeilen.map(function(z) {
            return '<div class="aenderung">' + esc(z.spalte) + ': ' + esc(datumDe(z.alt) || 'leer') + ' → <b>' + esc(datumDe(z.neu) || 'leer') + '</b></div>';
          }).join('') + '</span></label>';
      }).join('') + '</details><div class="knoepfe"><button class="haupt" style="flex:1" data-hja></button><button class="neben" style="flex:1" data-hnein>Abbrechen</button></div>';
    }
    e.innerHTML = html + '<div class="meldung" role="status"></div>';
    e.onclick = function(ev) { var b = ev.target.closest('[data-nr]'); if (b) { helferZu(); oeffne(b.getAttribute('data-nr')); } };
    e.scrollIntoView({ block: 'nearest' });
    if (!n) return;
    var ja = e.querySelector('[data-hja]'), wahl = function() { return a.vorschlag.filter(function(v, k) { return e.querySelector('[data-hnr="' + k + '"]').checked; }); };
    var zaehle = function() { var m = wahl().length; ja.textContent = 'Ändern (' + m + ')'; ja.disabled = !m; };
    zaehle();
    e.onchange = zaehle;
    var sperre = function() { alleIn(e, 'input,.knoepfe button', function(x) { x.disabled = true; }); };
    e.querySelector('[data-hnein]').onclick = function() { sperre(); e.querySelector('.knoepfe').remove(); melde(e.querySelector('.meldung'), 'Nichts geändert.'); };
    ja.onclick = function() {
      if (helferLaeuft) return;
      sperre();
      helferSperre(true);
      melde(e.querySelector('.meldung'), 'Ändere …');
      ruf('apiHelferAusfuehren', [wahl(), a.neueKategorien], function(r) {
        helferSperre(false);
        e.querySelector('.knoepfe').innerHTML = r.anzahl ? '<button class="neben" data-hzurueck>Rückgängig</button>' : '';
        e.querySelector('details').open = false;
        melde(e.querySelector('.meldung'), (r.anzahl === 1 ? '1 Dokument geändert.' : r.anzahl + ' Dokumente geändert.') +
          (r.uebersprungen ? ' ' + r.uebersprungen + ' übersprungen, weil sie inzwischen anders sind.' : ''));
        nachHelfer(r.umbenennen);
        if (r.anzahl) e.querySelector('[data-hzurueck]').onclick = function() {
          var b = this;
          if (helferLaeuft) return;
          b.disabled = true;
          helferSperre(true);
          melde(e.querySelector('.meldung'), 'Mache es rückgängig …');
          ruf('apiHelferZurueck', [r.zurueck], function(z) {
            helferSperre(false);
            b.remove();
            melde(e.querySelector('.meldung'), 'Rückgängig gemacht.' + (z.uebersprungen ? ' Was du danach selbst geändert hast, ist geblieben.' : ''));
            nachHelfer(z.umbenennen);
          }, function(err) { helferSperre(false); b.disabled = false; melde(e.querySelector('.meldung'), 'Nicht rückgängig gemacht: ' + text(err), true); });
        };
      }, function(err) {
        helferSperre(false);
        alleIn(e, 'input,.knoepfe button', function(x) { x.disabled = false; });
        melde(e.querySelector('.meldung'), 'Nicht geändert: ' + text(err), true);
      });
    };
  }
  /** Zeigt überall den neuen Stand und passt danach die Dateinamen in Drive an, in Portionen im Hintergrund */
  function nachHelfer(umbenennen) {
    detailSpeicher = {}; suchSpeicher = {};
    froh();
    ruf('apiStart', [], function(m) {
      var vorher = meta.kategorien;
      uebernehmeMeta(m);
      zuTunDaten = m.zuTun;
      zeigeZuTun();
      if (seite === 'suche') suchen();
      // Unter "Mehr" nur die Kategorien nachziehen, damit nicht gespeicherte Eingaben bleiben
      if (seite === 'mehr' && $('katListe')) {
        alle('#katListe .reihe', function(r) { var k = r.getAttribute('data-alt'); if (k && m.kategorien.indexOf(k) < 0) r.remove(); });
        $('katListe').insertAdjacentHTML('beforeend', m.kategorien.filter(function(k) { return vorher.indexOf(k) < 0; }).map(function(k) { return katZeile(k, k); }).join(''));
        klappInfos();
        ladeVerbrauch();
      }
    }, function() {});
    var weiter = function() { if (umbenennen.length) ruf('apiDateinamen', [umbenennen.splice(0, 20)], weiter, weiter); };
    weiter();
  }

  /** Führt tun() sofort aus und lässt die Zeile danach als Kopie sanft verschwinden. */
  function mitAbgang(b, tun) {
    var zeile = bewegt() && b.closest('.reihe'), nr = function(z) { var x = z && z.querySelector('[data-nr]'); return x ? x.getAttribute('data-nr') : ''; };
    if (!zeile) { tun(); return; }
    var kopie = zeile.cloneNode(true), hoehe = zeile.offsetHeight, danach = nr(zeile.nextElementSibling), davor = nr(zeile.previousElementSibling);
    var kasten = function(z) { return z.closest('.klapp').getAttribute('data-klapp'); }, titel = kasten(zeile);
    tun();
    froh();
    var finde = function(n) {
      return n && Array.prototype.filter.call(document.querySelectorAll('#zuTun .reihe'), function(z) {
        return nr(z) === n && kasten(z) === titel;
      })[0];
    };
    var ziel = finde(danach), vor = ziel ? null : finde(davor);
    if (!ziel && !vor) return;
    alleIn(kopie, 'input', function(c) { c.checked = true; });
    kopie.className += ' geht';
    kopie.setAttribute('aria-hidden', 'true');
    kopie.inert = true;
    (ziel || vor).insertAdjacentElement(ziel ? 'beforebegin' : 'afterend', kopie);
    kopie.animate([{ height: hoehe + 'px', opacity: 1 }, { height: hoehe + 'px', opacity: .9, offset: .5 }, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0 }], { duration: 620, easing: stilWahl.stil === 'pixel' ? 'steps(8)' : 'ease-in-out' }).onfinish = function() { kopie.remove(); };
  }
  function alleIn(el, sel, f) { Array.prototype.forEach.call(el.querySelectorAll(sel), f); }

  /** Lässt die ersten Einträge nacheinander erscheinen */
  function nacheinander(sel) {
    if (!bewegt()) return;
    var von = { pixel: 'translateY(16px)', fokus: 'translateY(8px)', register: 'translateY(30px)', kacheln: 'scale(.85)', milchglas: 'translateY(6px)', plakat: 'translateX(40px)' }[stilWahl.stil];
    alle(sel, function(el, n) {
      if (n < 8) el.animate([{ opacity: 0, transform: von }, { opacity: 1, transform: 'none' }], { duration: stilWahl.stil === 'milchglas' ? 450 : 240, delay: n * 40, easing: stilWahl.stil === 'pixel' ? 'steps(4)' : 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
    });
  }
  /** Zahlen auf den Kacheln federn, wenn sie sich ändern */
  function zahlenFedern(vorher) {
    if (!bewegt() || !vorher.length) return;
    alle('#s-start > .kacheln b', function(b, n) {
      if (vorher[n] !== b.textContent) b.animate([{ transform: 'none' }, { transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 420, easing: stilWahl.stil === 'pixel' ? 'steps(3)' : 'linear' });
    });
  }
  function ablegeBild() {
    return bewegt() ? '<div class="buehne" aria-hidden="true"><div class="blatt">Dokument<i></i><i></i><i></i><i></i></div><div class="vorn">Eingang</div><div class="wort">Abgelegt</div></div>' : '';
  }

  /** Auswahl unter "Mehr". Gilt sofort und wird gleich gespeichert. */
  function stilAuswahl() {
    return '<div class="box"><strong id="stilTitel">Stil</strong><div class="stile" role="radiogroup" aria-labelledby="stilTitel">' + STILE.map(function(s) {
      return '<button type="button" role="radio" data-stilwahl="' + s[0] + '" style="--a:' + s[4] + ';--b:' + s[5] + ';--c:' + s[6] + '"><i></i><span>' + s[1] + '</span><small>' + s[2] + '</small></button>';
    }).join('') + '</div><div id="stilMehr">' + haken('stilTiere', 'Tier zeigen', stilWahl.tiere) + haken('stilBewegung', 'Animationen', stilWahl.bewegung) + '</div>' +
      '<div class="meldung" id="stilMeldung" role="status"></div></div>';
  }
  function stilAuswahlBereit() {
    var markiere = function() {
      alle('[data-stilwahl]', function(b) { b.setAttribute('aria-checked', String(b.getAttribute('data-stilwahl') === stilWahl.stil)); });
      klappInfos();
    };
    var nimm = function(teil) {
      var alt = Object.assign({}, stilWahl);
      zeigeStil(Object.assign({}, stilWahl, teil));
      markiere();
      melde($('stilMeldung'), '');
      ruf('apiStil', [stilWahl], function(s) { Object.assign(meta.einstellungen, s); froh(); }, function(err) {
        zeigeStil(alt);
        if (!$('stilMeldung')) return;
        markiere();
        $('stilTiere').checked = alt.tiere; $('stilBewegung').checked = alt.bewegung;
        melde($('stilMeldung'), 'Nicht gespeichert: ' + text(err), true);
      });
    };
    markiere();
    alle('[data-stilwahl]', function(b) { b.onclick = function() { nimm({ stil: b.getAttribute('data-stilwahl') }); }; });
    $('stilTiere').onchange = function() { nimm({ tiere: this.checked }); };
    $('stilBewegung').onchange = function() { nimm({ bewegung: this.checked }); };
  }

  // ---- Jeder Kasten auf Übersicht, To-Do und Mehr lässt sich auf- und zuklappen ----
  var klappOffen = {}; // was du selbst auf- oder zugeklappt hast, z. B. { "s-start:Nach Kategorie": false }
  try { klappOffen = JSON.parse(localStorage.getItem('papierkramKlapp')) || {}; } catch (e) { /* dann alles wie am Anfang */ }
  /** Ohne Anzahl und Nummer, damit sich die App "Kiste 2026, Fach 2" auch als Fach 3 merkt */
  function klappName(ort, name) { return ort + ':' + name.replace(/ [(\d].*/, ''); }
  function klappAuf(ort, name, sonst) { var o = klappOffen[klappName(ort, name)]; return o === undefined ? sonst : o; }
  function klappMerken(d, offen) {
    klappOffen[klappName(d.closest('section').id, d.getAttribute('data-klapp'))] = offen;
    d.classList.add('bewegt');
    try { localStorage.setItem('papierkramKlapp', JSON.stringify(klappOffen)); } catch (e) { /* gilt dann bis zum Schließen */ }
  }
  /** inhalt ist fertiges HTML. zusatz steht hinter dem Namen, z. B. die Anzahl. */
  function klappKasten(ort, name, zusatz, inhalt, zu) {
    return '<details class="box klapp" data-klapp="' + esc(name) + '"' + (klappAuf(ort, name, !zu) ? ' open' : '') + '><summary><strong>' + esc(name) + zusatz + '</strong><small></small></summary><div class="inhalt">' + inhalt + '</div></details>';
  }
  var ALLE_KLAPP = '<div class="alleklapp"><button class="neben klein" data-alleklapp hidden></button></div>';
  /** Ist etwas offen, klappt der Knopf alles ein, sonst alles aus */
  function klappKnopf() {
    alle('[data-alleklapp]', function(b) {
      var s = b.closest('section');
      b.hidden = !s.querySelector('.klapp');
      b.textContent = s.querySelector('.klapp[open]') ? 'Alle einklappen' : 'Alle ausklappen';
    });
  }
  document.addEventListener('click', function(ev) {
    var kopf = ev.target.closest('.klapp > summary'), knopf = ev.target.closest('[data-alleklapp]');
    if (kopf) { klappMerken(kopf.parentNode, !kopf.parentNode.open); setTimeout(klappKnopf); }
    if (!knopf) return;
    var s = knopf.closest('section'), offen = !s.querySelector('.klapp[open]');
    alleIn(s, '.klapp', function(d) { klappMerken(d, offen); d.open = offen; });
    klappKnopf();
  });
  /** Baut die Kästen unter "Mehr" um. Dort ist am Anfang alles zu. */
  function klappbar() {
    var titel = null;
    Array.prototype.slice.call($('s-mehr').children).forEach(function(k) {
      if (k.tagName === 'H2' && k.textContent !== 'Einstellungen') { titel = document.createElement('strong'); titel.textContent = k.textContent; k.remove(); return; }
      if (!k.classList.contains('box')) return;
      var name = titel || k.querySelector('strong'), d = document.createElement('details'), s = document.createElement('summary'), info = document.createElement('small');
      titel = null;
      d.className = 'box klapp';
      d.setAttribute('data-klapp', name.textContent);
      d.open = klappAuf('s-mehr', name.textContent, false);
      k.replaceWith(d);
      s.append(name, info);
      d.append(s, k);
      k.className = 'inhalt';
    });
    $('s-mehr').onchange = klappInfos;
    klappInfos();
    klappKnopf();
  }
  /** Kurzer Stand rechts neben dem Titel, damit man zum Nachsehen nicht aufklappen muss */
  function klappInfo(name, t, rot) {
    var k = document.querySelector('[data-klapp="' + name + '"] > summary small');
    if (k) { k.textContent = t; k.className = rot ? 'fehler' : ''; }
  }
  function klappInfos() {
    var w = function(id) { return $(id).selectedOptions[0].textContent; };
    klappInfo('Stil', STILE.filter(function(s) { return s[0] === stilWahl.stil; })[0][1]);
    klappInfo('Anzeige', { sonne: 'Nach Sonnenstand', auto: 'Wie das Gerät', hell: 'Hell', dunkel: 'Dunkel' }[$('design').value]);
    klappInfo('Eingang prüfen', w('intervall'));
    klappInfo('E-Mails an dich', { sofort: 'Sofort', taeglich: 'Einmal am Tag', probleme: 'Nur bei Problemen' }[$('mail').value]);
    klappInfo('Kiste', $('kiste').value);
    klappInfo('Kategorien', String(Array.prototype.filter.call(document.querySelectorAll('#katListe input'), function(i) { return i.value.trim(); }).length));
  }

  function design() {
    var e = meta ? meta.einstellungen : { design:'sonne', schrift:16 }, jetzt = Date.now(), sonne = sonnenstand(jetzt);
    var dunkel = e.design === 'dunkel' || (e.design === 'auto' && dunkelWunsch.matches) || (e.design === 'sonne' && sonne.nacht);
    if (ansicht && !(ansicht.bis > jetzt)) merkeAnsicht(null);
    if (ansicht) dunkel = !!ansicht.dunkel;
    document.documentElement.setAttribute('data-dunkel', dunkel ? '1' : '0');
    document.documentElement.style.fontSize = e.schrift + 'px';
    zeigeStil(meta && e);
    var t = dunkel ? 'Zur hellen Ansicht wechseln' : 'Zur dunklen Ansicht wechseln';
    $('ansicht').title = t;
    $('ansicht').setAttribute('aria-label', t);
  }
  $('ansicht').onclick = function() {
    merkeAnsicht({ dunkel: document.documentElement.getAttribute('data-dunkel') !== '1', bis: sonnenstand(Date.now()).bis });
    design();
  };
  if (dunkelWunsch.addEventListener) dunkelWunsch.addEventListener('change', design);
  setInterval(design, 60000);
  document.addEventListener('visibilitychange', function() { if (!document.hidden) design(); });

  function uebernehmeMeta(m) {
    meta = m;
    design();
    $('anzahl').textContent = m.anzahl + ' Beispiele';
    $('helferKnopf').hidden = false;
    var fuelle = function(id, leer, werte, aktuell) { $(id).innerHTML = '<option value="">' + leer + '</option>' + optionen(werte, aktuell); };
    fuelle('kategorie', 'Alle Kategorien', m.alleKategorien, zustand.kategorie);
    fuelle('jahr', 'Alle Jahre', m.jahre, zustand.jahr);
    fuelle('fAbsender', 'Alle', m.absender, zustand.absender);
  }

  function start() {
    ruf('apiStart', [], function(m) { uebernehmeMeta(m); zuTunDaten = m.zuTun; zeigeZuTun(); ladeOrdner(); }, function(e) {
      $('s-start').innerHTML = '<div class="box"><p class="fehler">Laden nicht möglich: ' + esc(text(e)) + '</p><button class="haupt" id="startNochmal">Nochmal versuchen</button></div>';
      $('startNochmal').onclick = start;
    });
  }

  function wechsle(s) {
    seite = s;
    alle('nav button', function(b) { b.classList.toggle('an', b.getAttribute('data-seite') === s); });
    document.documentElement.setAttribute('data-ort', s);
    zeigeMarke();
    ['start', 'zutun', 'suche', 'neu', 'mehr'].forEach(function(n) { $('s-' + n).hidden = n !== s; });
    nachOben();
    // Dateien lassen sich nur hineinziehen, wenn kein Dokument offen ist
    if (s === 'neu' && istDoppelt() && !ungespeichert()) schliesse();
    if (!meta) return;
    if (s === 'zutun' || s === 'start') ladeZuTun();
    if (s === 'suche') suchen();
    if (s === 'mehr') zeigeMehr();
  }
  alle('nav button', function(b) { b.onclick = function() { wechsle(b.getAttribute('data-seite')); }; });

  function aktualisiere() {
    suchSpeicher = {};
    if (seite === 'zutun' || seite === 'start') ladeZuTun();
    if (seite === 'suche') suchen();
  }

  // ---- To-Do ----
  var zuTunDaten = null, ordner = { fehler: [], wartend: 0, mailFragen: [] };

  function ladeZuTun() {
    var nr = ++zuTunZaehler;
    ladeOrdner();
    ruf('apiZuTun', [], function(d) { if (nr === zuTunZaehler) { zuTunDaten = d; zeigeZuTun(); } }, function(e) {
      if (nr !== zuTunZaehler) return;
      if (zuTunDaten) { melde($('pruefMeldung'), 'Auffrischen nicht möglich: ' + text(e), true); return; }
      $('zuTun').innerHTML = '<div class="box"><p class="fehler">Laden nicht möglich: ' + esc(text(e)) + '</p><button class="haupt" id="ztNochmal">Nochmal versuchen</button></div>';
      $('ztNochmal').onclick = ladeZuTun;
    });
  }

  function ladeOrdner() {
    ruf('apiOrdner', [], function(o) {
      var neu = JSON.stringify(o) !== JSON.stringify(ordner);
      ordner = o;
      if (neu && zuTunDaten) zeigeZuTun();
    }, function() {});
  }

  function auf(d, zusatz) {
    bekannt[d.nummer] = d;
    return '<button class="auf text" data-nr="' + esc(d.nummer) + '"><span class="nr">' + esc(d.nummer) + '</span> ' + esc(d.titel) +
      '<div class="meta">' + esc(d.absender) + (d.betrag ? ' · ' + esc(d.betrag) : '') + '</div>' + (zusatz || '') + '</button>';
  }
  function abschnitt(titel, anzahl, inhalt, zu) {
    return anzahl ? klappKasten('s-zutun', titel, ' (' + anzahl + ')', inhalt, zu) : '';
  }

  function zeigeZuTun() {
    var d = Object.assign({}, zuTunDaten, ordner);
    d.papier = d.papier.filter(function(k) { return papierWartet.indexOf(k.nummer) < 0 && papierUnterwegs.indexOf(k.nummer) < 0; });
    zeigeUebersicht(d);
    var frist = function(k) {
      return '<div class="reihe umbruch">' + auf(k, fristZeile(k) + (k.fristText ? '<div class="meta">' + esc(k.fristText) + '</div>' : '')) +
        '<div class="knoepfe rechtsbuendig">' + terminKurz(k, 'frist') + '<button class="neben klein" data-erledigt="' + esc(k.nummer) + '">Erledigt</button></div></div>';
    };
    var kuendigung = function(k) {
      return '<div class="reihe umbruch">' + auf(k, '<div class="frist">Kündigen bis: ' + esc(datumDe(k.naechsteKuendigung)) + '</div>') + terminKurz(k, 'kuendigung') + '</div>';
    };
    var html = '';
    if (d.wartend) html += '<div class="info">' + d.wartend + (d.wartend === 1 ? ' Datei wartet' : ' Dateien warten') + ' im Eingang.</div>';
    var hinweise = d.sicherung || [];
    html += abschnitt('Sicherung prüfen', hinweise.length, hinweise.map(function(h) { return '<div class="reihe"><span class="text">' + esc(h) + '</span></div>'; }).join(''));
    html += abschnitt('Fehlgeschlagen', d.fehler.length, d.fehler.map(function(f) {
      return '<div class="reihe"><a class="text" href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.name) + '</a>' +
        '<button class="neben klein" data-erneut="' + esc(f.id) + '">Erneut versuchen</button></div>';
    }).join(''));
    html += abschnitt('Mail von unbekanntem Absender ablegen?', d.mailFragen.length, d.mailFragen.map(function(f) {
      var b = function(antwort, t) { return '<button class="neben klein" data-mail="' + esc(f.id) + '" data-antwort="' + antwort + '">' + t + '</button>'; };
      return '<div class="reihe" style="display:block"><a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.betreff) + '</a>' +
        '<div class="meta" style="overflow-wrap:anywhere">' + esc(f.von) + ' · ' + esc(datumDe(f.datum)) + '</div>' +
        (f.grund === 'echt' ? '<div class="meta fehler">Google konnte den Absender nicht bestätigen, er könnte gefälscht sein.</div>' : '') +
        '<div class="knoepfe">' + (f.grund === 'neu' ? b('immer', 'Absender immer ablegen') : '') + b('einmal', 'Einmal ablegen') + b('nein', 'Nicht ablegen') + '</div></div>';
    }).join(''));
    html += abschnitt('Bitte beantworten', d.pruefen.length, d.pruefen.map(function(k) {
      var doppelt = k.art === 'doppelt', a = k.anderes;
      return '<div class="reihe" style="display:block"><strong>' + (doppelt ? 'Doppelt? ' : 'Ersetzt das neue Dokument das alte? ') + '</strong>' +
        '<div class="reihe">' + auf(k, '<div class="meta">neu, Dokument vom ' + esc(datumDe(k.dokumentdatum)) + '</div>') + '</div>' +
        '<div class="reihe">' + auf(a, '<div class="meta">schon da, Dokument vom ' + esc(datumDe(a.dokumentdatum)) + '</div>') + '</div>' +
        '<div class="knoepfe">' + (doppelt
          ? knopf(k, 'doppelt', 'Ja, ' + k.nummer + ' ist doppelt')
          : knopf(k, 'ersetzt', 'Ja, ' + a.nummer + ' ist ersetzt') + knopf(k, 'zusammen', 'Beide gelten, gehören zusammen')) +
          knopf(k, 'nein', 'Nein, nichts davon') + '</div></div>';
    }).join(''));
    var fragen = [];
    d.terminFragen.forEach(function(k) {
      Object.keys(k.termine).forEach(function(art) {
        var f = terminFrage(k, art);
        if (f) fragen.push('<div class="reihe" style="display:block"><div class="reihe">' + auf(k) + '</div>' + f + '</div>');
      });
    });
    html += abschnitt('Termin im Kalender noch richtig?', fragen.length, fragen.join(''));
    html += abschnitt('Nummer aufs Papier schreiben', d.papier.length,
      '<p class="meta">Haken setzen, sobald die Nummer auf dem Blatt steht und es in der Kiste liegt.</p>' + d.papier.map(function(k) {
        return '<div class="reihe"><input type="checkbox" data-papier="' + esc(k.nummer) + '" aria-label="' + esc(k.nummer) + ' beschriftet">' +
          auf(k, '<div class="meta">' + esc(k.ablageort) + '</div>') + '</div>';
      }).join('') + (d.papier.length > 1 ? '<button class="neben" id="alleAbhaken">Alle ' + d.papier.length + ' abhaken</button>' : ''), d.papier.length > 8);
    html += abschnitt('Nächste Fristen', d.naechste.length, d.naechste.map(frist).join(''));
    html += abschnitt('Kündigungsfristen', d.uebersicht.kuendigungen.length, d.uebersicht.kuendigungen.map(kuendigung).join(''), d.uebersicht.kuendigungen.length > 8);
    html += abschnitt('Überfällig', d.ueberfaellig.length, d.ueberfaellig.map(frist).join(''), d.ueberfaellig.length > 8);
    html += abschnitt('Datum nachsehen', d.datum.length, '<p class="meta">Hier stand kein gültiges Datum. Öffne das Dokument und trage es unter „Bearbeiten“ ein.</p>' + d.datum.map(function(k) {
      return '<div class="reihe">' + auf(k, '<div class="meta">' + k.gelesen.map(function(g) { return esc(g[0]) + ', gelesen: „' + esc(g[1]) + '“'; }).join('<br>') + '</div>') +
        '<button class="neben klein" data-lesbar="' + esc(k.nummer) + '" data-datum="1">Passt so</button></div>';
    }).join(''));
    html += abschnitt('Nachtrag ansehen', d.nachtraege.length, '<p class="meta">Ein Nachtrag nennt ein neues Datum oder ist noch nicht gelesen. Öffne das Dokument und antworte dort.</p>' +
      d.nachtraege.map(function(k) { return '<div class="reihe">' + auf(k) + '</div>'; }).join(''));
    html += abschnitt('Original aussortieren', d.aussortieren.length, '<p class="meta">Diese Originale wolltest du nur bis zu diesem Tag aufheben. Tippe auf „Aussortiert“, wenn das Papier weg ist. Die Datei bleibt in PaperDarko.</p>' +
      d.aussortieren.map(function(k) {
        return '<div class="reihe">' + auf(k, '<div class="meta">' + esc(k.ablageort) + ' · bis ' + esc(datumDe(k.aufhebenBis)) + '</div>') +
          '<button class="neben klein" data-aussortiert="' + esc(k.nummer) + '">Aussortiert</button></div>';
      }).join(''), d.aussortieren.length > 8);
    html += abschnitt('Schlecht lesbar', d.schlecht.length, d.schlecht.map(function(k) {
      return '<div class="reihe">' + auf(k) + '<button class="neben klein" data-lesbar="' + esc(k.nummer) + '">Passt so</button></div>';
    }).join(''));
    html += '<div class="meldung" id="ztMeldung" role="status"></div>';
    if (!hinweise.length && !d.fehler.length && !d.mailFragen.length && !d.pruefen.length && !d.datum.length && !d.nachtraege.length && !fragen.length && !d.papier.length && !d.naechste.length && !d.ueberfaellig.length && !d.aussortieren.length && !d.schlecht.length) {
      html += '<div class="info">Alles erledigt.</div>';
    }
    $('zuTun').innerHTML = html;
    klappKnopf();
    if ($('alleAbhaken')) $('alleAbhaken').onclick = function() {
      // Zweiter Tipp nötig, damit es nicht aus Versehen passiert
      if (!this.getAttribute('data-sicher')) { this.setAttribute('data-sicher', '1'); this.textContent = 'Wirklich alle ' + d.papier.length + '? Nochmal tippen'; return; }
      hakeAb(d.papier.map(function(k) { return k.nummer; }));
    };
  }

  // ---- Kalender ----
  /** Knopf oder Hinweis in den Listen */
  function terminKurz(k, art) {
    var t = k.termine && k.termine[art];
    if (!t || t.lage === 'anpassen' || t.lage === 'entfernen') return '';
    return t.lage === 'drin' ? '<span class="meta">Im Kalender</span>'
      : '<button class="neben klein" data-termin="' + esc(k.nummer) + '" data-art="' + art + '">In den Kalender</button>';
  }
  /** Rückfrage, wenn der Termin nicht mehr zur Frist passt. "" = nichts zu fragen. */
  function terminFrage(k, art) {
    var t = k.termine && k.termine[art], name = art === 'frist' ? 'Die Frist' : 'Die Kündigungsfrist';
    if (!t || (t.lage !== 'anpassen' && t.lage !== 'entfernen')) return '';
    var tut = function(aktion, text) { return '<button class="neben klein" data-tut="' + aktion + '" data-termnr="' + esc(k.nummer) + '" data-art="' + art + '">' + esc(text) + '</button>'; };
    return '<p class="meta" style="margin:6px 0 0">' + (t.lage === 'anpassen'
      ? name + ' ist jetzt am ' + esc(datumDe(t.datum)) + ', im Kalender steht der ' + esc(datumDe(t.eingetragen)) + '.'
      : name + ' ist nicht mehr offen, der Termin am ' + esc(datumDe(t.eingetragen)) + ' steht noch im Kalender.') + '</p><div class="knoepfe">' +
      (t.lage === 'anpassen' ? tut('anpassen', 'Auf ' + datumDe(t.datum) + ' ändern') : '') + tut('entfernen', 'Termin entfernen') + tut('behalten', 'So lassen') + '</div>';
  }
  /** Kasten in der Detailansicht */
  function terminBox(d, art) {
    var t = d.termine && d.termine[art];
    if (!t) return '';
    if (t.lage === 'anbieten') return '<button class="neben" data-termin="' + esc(d.nummer) + '" data-art="' + art + '">In den Kalender</button>';
    if (t.lage !== 'drin') return terminFrage(d, art);
    return '<div class="fertig" style="margin-top:10px">Im Kalender am ' + esc(datumDe(t.eingetragen)) + '</div>' +
      '<button class="neben" data-tut="entfernen" data-termnr="' + esc(d.nummer) + '" data-art="' + art + '">Aus dem Kalender entfernen</button>';
  }

  var terminOffen = null; // { k, art, fertig }
  /** Zeigt den Vorschlag. Eingetragen wird erst mit "Eintragen". */
  function frageTermin(k, art, fertig) {
    var t = k.termine[art];
    terminOffen = { k: k, art: art, fertig: fertig };
    $('tText').textContent = k.nummer + ' ' + k.titel + (art === 'kuendigung' ? '. Das Datum ist gelesen oder berechnet, prüfe es bitte im Vertrag.' : '');
    $('tTitel').value = t.titel;
    $('tDatum').value = t.datum;
    $('tErinnerung').value = String(t.erinnerung);
    $('tEintragen').disabled = false;
    melde($('tMeldung'), '');
    $('termin').hidden = false;
    $('termin').scrollTop = 0;
    $('tEintragen').focus();
  }
  function terminZu() { terminOffen = null; $('termin').hidden = true; }
  $('tAbbrechen').onclick = terminZu;
  $('tEintragen').onclick = function() {
    var o = terminOffen, b = this;
    if (!o) return;
    b.disabled = true;
    melde($('tMeldung'), 'Trage ein …');
    ruf('apiTermin', [o.k.nummer, o.art, 'eintragen', { titel: $('tTitel').value, datum: $('tDatum').value, erinnerung: Number($('tErinnerung').value) }], function(neu) {
      detailSpeicher = {}; suchSpeicher = {};
      if (terminOffen === o) terminZu();
      froh();
      o.fertig(neu);
    }, function(e) {
      if (terminOffen !== o) return;
      b.disabled = false;
      melde($('tMeldung'), text(e), true);
    });
  };

  // ---- Rückfrage vor dem Löschen ----
  var frageOffen = null;
  /** knoepfe = [[Text, tun(fertig, fehler)]]. Erst ein Tipp auf einen davon ändert etwas. */
  function frage(kopf, html, knoepfe) {
    var o = frageOffen = {};
    $('fKopf').textContent = kopf;
    $('fText').innerHTML = html;
    $('fKnoepfe').innerHTML = knoepfe.map(function(k) { return '<button class="haupt">' + esc(k[0]) + '</button>'; }).join('');
    melde($('fMeldung'), '');
    $('fAbbrechen').disabled = false;
    $('fAbbrechen').textContent = 'Abbrechen';
    alle('#fKnoepfe button', function(b, n) {
      b.onclick = function() {
        var sperre = function(an) { o.laeuft = an; alle('#frage button, #frage input', function(x) { x.disabled = an; }); };
        sperre(true);
        melde($('fMeldung'), 'Einen Moment …');
        knoepfe[n][1](function() { if (frageOffen === o) { o.laeuft = false; frageZu(); } }, function(e) {
          if (frageOffen !== o) return;
          sperre(false);
          melde($('fMeldung'), text(e), true);
        });
      };
    });
    $('frage').hidden = false;
    $('frage').scrollTop = 0;
    $('fAbbrechen').focus();
    return o;
  }
  function frageZu() { if (frageOffen && frageOffen.laeuft) return; if (frageOffen && frageOffen.aufraeumen) frageOffen.aufraeumen(); frageOffen = null; $('frage').hidden = true; }
  $('fAbbrechen').onclick = frageZu;

  function geloeschtHtml(nr, hinweis) {
    return '<div class="box"><strong>' + esc(nr) + ' ist gelöscht</strong><p class="meta">Du kannst es 30 Tage lang zurückholen, hier oder unter „Mehr“ bei „Sicherung“. Die Nummer wird nicht neu vergeben.</p>' + (hinweis ? '<p class="fehler">' + esc(hinweis) + '</p>' : '') +
      '<button class="neben" id="doch">Rückgängig</button><div class="meldung" id="dochMeldung" role="status"></div></div>';
  }
  function holeZurueck(nr, knopf, meldung, fertig) {
    knopf.disabled = true;
    melde(meldung, 'Hole zurück …');
    ruf('apiLoeschenZurueck', [nr], function(d) {
      detailSpeicher = {}; suchSpeicher = {};
      detailSpeicher[nr] = d;
      fertig();
    }, function(e) { knopf.disabled = false; melde(meldung, text(e), true); });
  }

  function frageLoeschen(d) {
    var termine = Object.keys(d.termine || {}).filter(function(art) { return d.termine[art].eingetragen; });
    var n = d.nachtraege.length;
    frage(d.nummer + ' löschen?', '<p>' + esc(d.titel) + (d.absender ? ', ' + esc(d.absender) : '') + '</p>' +
      '<p class="meta">' + (n ? 'Auch ' + (n === 1 ? 'der Nachtrag wird' : 'die ' + n + ' Nachträge werden') + ' gelöscht. ' : '') +
      'Die Dateien kommen in den Papierkorb von Google Drive. 30 Tage lang kannst du alles zurückholen, danach ist es dort endgültig weg. In älteren Sicherungen und in der Kopie auf dem PC bleibt es erhalten.</p>' +
      (d.vonPapier ? '<p class="meta">Das Blatt nimmst du selbst heraus: ' + esc(d.ablageort) + '.</p>' : '') +
      (termine.length ? haken('fTermin', 'Auch aus dem Kalender entfernen: ' + termine.map(function(art) {
        return (art === 'frist' ? 'Frist' : 'Kündigungsfrist') + ' am ' + esc(datumDe(d.termine[art].eingetragen)); }).join(' und '), true) : ''),
      [['Ja, löschen', function(fertig, fehler) {
        ruf('apiLoeschen', [d.nummer, !!$('fTermin') && $('fTermin').checked], function(erg) {
          detailSpeicher = {}; suchSpeicher = {};
          fertig();
          if (offeneNr !== d.nummer) { aktualisiere(); return; }
          geaendert = true;
          ungespeichert = function() { return false; };
          $('dInhalt').innerHTML = geloeschtHtml(d.nummer, erg.hinweis);
          $('detail').scrollTop = 0;
          $('doch').onclick = function() { holeZurueck(d.nummer, this, $('dochMeldung'), function() { if (offeneNr === d.nummer) oeffne(d.nummer); }); };
        }, fehler);
      }]]);
  }

  // ---- Dokumente auf dem Gerät speichern ----
  var ZIP_TEIL = 500 * 1024 * 1024; // darüber lieber mehrere ZIP-Dateien
  var crcTafel = null;
  function crc32(b) {
    if (!crcTafel) {
      crcTafel = new Uint32Array(256);
      for (var n = 0; n < 256; n++) { var w = n; for (var k = 0; k < 8; k++) w = w & 1 ? (w >>> 1) ^ 0xEDB88320 : w >>> 1; crcTafel[n] = w; }
    }
    var c = -1;
    for (var i = 0; i < b.length; i++) c = crcTafel[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }
  function utf8(t) { return new TextEncoder().encode(t); }
  function zipEintrag(name, bytes) { return { name: name, groesse: bytes.length, crc: crc32(bytes), daten: new Blob([bytes]) }; }
  /** Packt Einträge ohne Verkleinern, denn PDF und Fotos sind schon klein gerechnet. */
  function zip(eintraege, typ) {
    var j = new Date(), zeit = j.getHours() << 11 | j.getMinutes() << 5 | j.getSeconds() >> 1, tag = (j.getFullYear() - 1980) << 9 | (j.getMonth() + 1) << 5 | j.getDate();
    var teile = [], verzeichnis = [], stelle = 0, laenge = 0;
    /** felder = [Anzahl Bytes, Wert], kleinstes Byte zuerst */
    var kopf = function(felder) {
      var b = [];
      felder.forEach(function(f) { for (var i = 0; i < f[0]; i++) b.push(Math.floor(f[1] / Math.pow(256, i)) & 255); });
      return new Uint8Array(b);
    };
    eintraege.forEach(function(e) {
      var name = utf8(e.name), gemeinsam = [[2, 20], [2, 0x0800], [2, 0], [2, zeit], [2, tag], [4, e.crc], [4, e.groesse], [4, e.groesse], [2, name.length], [2, 0]];
      teile.push(kopf([[4, 0x04034b50]].concat(gemeinsam)), name, e.daten);
      verzeichnis.push(kopf([[4, 0x02014b50], [2, 20]].concat(gemeinsam, [[2, 0], [2, 0], [2, 0], [4, 0], [4, stelle]])), name);
      stelle += 30 + name.length + e.groesse;
      laenge += 46 + name.length;
    });
    return new Blob(teile.concat(verzeichnis, [kopf([[4, 0x06054b50], [2, 0], [2, 0], [2, eintraege.length], [2, eintraege.length], [4, laenge], [4, stelle], [2, 0]])]), { type: typ });
  }
  /** Kleine Excel-Datei. Alles steht als Text darin, also ohne Formeln und ohne umgedeutete Nummern. */
  function excel(zeilen) {
    var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', art = 'http://schemas.openxmlformats.org/', paket = 'application/vnd.openxmlformats-';
    var beziehung = function(typ, ziel) {
      return xml + '<Relationships xmlns="' + art + 'package/2006/relationships"><Relationship Id="rId1" Type="' + art + 'officeDocument/2006/relationships/' + typ + '" Target="' + ziel + '"/></Relationships>';
    };
    var blatt = xml + '<worksheet xmlns="' + art + 'spreadsheetml/2006/main"><cols><col min="1" max="' + zeilen[0].length + '" width="22" customWidth="1"/></cols><sheetData>' + zeilen.map(function(z) {
      return '<row>' + z.map(function(w) {
        return '<c t="inlineStr"><is><t xml:space="preserve">' + esc(String(w).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').slice(0, 32000)) + '</t></is></c>'; }).join('') + '</row>';
    }).join('') + '</sheetData></worksheet>';
    return zip([
      ['[Content_Types].xml', xml + '<Types xmlns="' + art + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + paket + 'officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + paket + 'officedocument.spreadsheetml.worksheet+xml"/></Types>'],
      ['_rels/.rels', beziehung('officeDocument', 'xl/workbook.xml')],
      ['xl/workbook.xml', xml + '<workbook xmlns="' + art + 'spreadsheetml/2006/main" xmlns:r="' + art + 'officeDocument/2006/relationships"><sheets><sheet name="Dokumente" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', beziehung('worksheet', 'worksheets/sheet1.xml')],
      ['xl/worksheets/sheet1.xml', blatt]
    ].map(function(d) { return zipEintrag(d[0], utf8(d[1])); }), paket + 'officedocument.spreadsheetml.sheet');
  }

  function megabyte(n) { return n < 1e5 ? 'unter 0,1 MB' : komma(n / 1e6, n < 1e7 ? 1 : 0) + ' MB'; }
  /** Holt die Dateien zum Filter (siehe apiSpeichernListe) und bietet sie zum Speichern an. Schließen bricht ab. */
  function speichereDateien(titel, filter) {
    var o = frage(titel, '<p id="zStand">Suche die Dokumente …</p><div class="lade" aria-hidden="true"><i class="lb" id="zBalken"></i></div><p class="meta">Lass diese Seite so lange offen. In PaperDarko ändert sich nichts.</p>', []);
    var offen = function() { return frageOffen === o; };
    var liste, warten = [], einzeln = [], laufen = 0, fertig = 0, dateien = {}, probleme = [], namen = {}, angehalten = false;

    /** Name in der ZIP-Datei: ohne verbotene Zeichen, keiner doppelt */
    var pfad = function(nr, name) {
      name = String(name).replace(/[\\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/[. ]+$/, '') || nr;
      var p = nr.slice(0, 4) + '/' + name, n = 1;
      while (namen[p.toLowerCase()]) { n++; p = nr.slice(0, 4) + '/' + name.replace(/(\.[A-Za-z0-9]+)?$/, ' (' + n + ')$1'); }
      namen[p.toLowerCase()] = true;
      return p;
    };
    var bezeichnung = function(t) { return t[0] + (t[1] ? ', Nachtrag ' + t[1] : ''); };
    var angekommen = function(t, d) {
      if (d.daten !== undefined) {
        var roh = atob(d.daten), bytes = new Uint8Array(roh.length);
        for (var i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
        (dateien[t[0]] = dateien[t[0]] || []).push({ n: t[1], e: zipEintrag(pfad(t[0], d.name), bytes) });
      } else if (d.fehler && !d.endgueltig && (t[2] = (t[2] || 0) + 1) < 3) { warten.push(t); return; }
      else probleme.push(bezeichnung(t) + (d.zuGross ? ' (zu groß, bitte in Google Drive herunterladen)' : d.fehlt ? ' (Datei nicht gefunden)' : ' (' + d.fehler + ')'));
      fertig++;
    };
    var hole = function(stapel, versuch) {
      ruf('apiSpeichernDateien', [stapel.map(function(t) { return [t[0], t[1]]; })], function(erg) {
        if (!offen()) return;
        laufen--;
        erg.forEach(function(d, n) { angekommen(stapel[n], d); });
        warten = stapel.slice(erg.length).concat(warten);
        weiter();
      }, function(e) {
        if (!offen()) return;
        if (versuch < 3) { setTimeout(function() { if (offen()) hole(stapel, versuch + 1); }, versuch * 2000); return; }
        // Liegt es an der Verbindung oder an einer Datei? Ein Aufruf ohne Dateien zeigt es.
        ruf('apiSpeichernDateien', [[]], function() {
          if (!offen()) return;
          laufen--;
          if (stapel.length > 1) einzeln = einzeln.concat(stapel);
          else angekommen(stapel[0], { fehler: 'Google liefert die Datei nicht', endgueltig: true });
          weiter();
        }, function() {
          if (!offen()) return;
          laufen--;
          if (stapel.length > 1) warten = stapel.concat(warten); else einzeln = stapel.concat(einzeln);
          angehalten = true;
          $('zBalken').parentNode.className = 'lade mit halt';
          melde($('fMeldung'), 'Es ging nicht weiter: ' + text(e), true);
          $('fKnoepfe').innerHTML = '<button class="haupt">Weiter versuchen</button>';
          $('fKnoepfe').firstChild.onclick = function() { angehalten = false; $('fKnoepfe').innerHTML = ''; melde($('fMeldung'), ''); weiter(); };
        });
      });
    };
    var weiter = function() {
      $('zStand').textContent = fertig + ' von ' + liste.teile.length + (liste.teile.length === 1 ? ' Datei' : ' Dateien') + ' geholt …';
      $('zBalken').parentNode.className = 'lade mit' + (angehalten ? ' halt' : '');
      $('zBalken').style.width = Math.max(4, 100 * fertig / liste.teile.length) + '%';
      while (!angehalten && warten.length + einzeln.length && laufen < 3) { laufen++; hole(warten.length ? warten.splice(0, 15) : einzeln.splice(0, 1), 1); }
      if (!warten.length && !einzeln.length && !laufen) packen();
    };
    var packen = function() {
      var alleE = [], groesse = 0, heute = new Date(), z2 = function(n) { return ('0' + n).slice(-2); };
      var zeilen = liste.zeilen.map(function(z) {
        var d = (dateien[z[0]] || []).sort(function(a, b) { return a.n - b.n; }).map(function(x) { return x.e; });
        alleE = alleE.concat(d);
        return z.concat(d.map(function(e) { return e.name; }).join('\n'));
      });
      var pakete = [], stand = heute.getFullYear() + '-' + z2(heute.getMonth() + 1) + '-' + z2(heute.getDate());
      var anbieten = function() {
        var links = pakete.map(function(p) { groesse += p.blob.size; return { name: p.name, groesse: p.blob.size, url: URL.createObjectURL(p.blob) }; });
        o.aufraeumen = function() { setTimeout(function() { links.forEach(function(l) { URL.revokeObjectURL(l.url); }); }, 60000); };
        $('fText').innerHTML = '<p>' + (alleE.length ? alleE.length + (alleE.length === 1 ? ' Datei ist' : ' Dateien sind') + ' bereit, ' + megabyte(groesse) + '.' : 'Es ließ sich keine Datei holen.') + '</p>' +
          links.map(function(l) { return '<a class="dateilink" href="' + l.url + '" download="' + esc(l.name) + '">' + (links.length > 1 ? esc(l.name) : 'Jetzt speichern') + '</a>'; }).join('') +
          (links.length ? '<p class="meta">Du findest ' + (links.length > 1 ? 'sie' : 'die Datei') + ' danach bei den Downloads und kannst sie überall hin kopieren. Ein Passwort hat sie nicht.</p>' : '') +
          (probleme.length ? '<p class="fehler">Nicht dabei: ' + esc(probleme.slice(0, 20).join(', ')) + (probleme.length > 20 ? ' und ' + (probleme.length - 20) + ' weitere' : '') + '</p>' : '');
        $('fAbbrechen').textContent = 'Schließen';
      };
      if (!alleE.length) { anbieten(); return; }
      if (alleE.length === 1 && filter.nummer) { pakete.push({ name: alleE[0].name.slice(5), blob: alleE[0].daten }); anbieten(); return; }
      $('zStand').textContent = 'Packe alles zusammen …';
      excel([liste.kopf.concat('Dateien')].concat(zeilen)).arrayBuffer().then(function(b) {
        if (!offen()) return;
        var gruppen = [[zipEintrag('Verzeichnis.xlsx', new Uint8Array(b))]], summe = 0;
        alleE.forEach(function(e) {
          if (summe && summe + e.groesse > ZIP_TEIL) { gruppen.push([]); summe = 0; }
          gruppen[gruppen.length - 1].push(e);
          summe += e.groesse;
        });
        gruppen.forEach(function(g, n) {
          pakete.push({ name: 'PaperDarko ' + (filter.nummer || stand) + (gruppen.length > 1 ? ' Teil ' + (n + 1) + ' von ' + gruppen.length : '') + '.zip', blob: zip(g, 'application/zip') });
        });
        anbieten();
      }).catch(function(e) { if (offen()) { $('zBalken').parentNode.className = 'lade mit halt'; melde($('fMeldung'), 'Fehler: ' + text(e), true); } });
    };
    ruf('apiSpeichernListe', [filter], function(l) {
      if (!offen()) return;
      liste = l;
      warten = l.teile.slice();
      weiter();
    }, function(e) { if (offen()) { $('fText').innerHTML = ''; melde($('fMeldung'), text(e), true); } });
  }

  // ---- Nachträge: weitere Seiten unter derselben Nummer ----
  var anhangAn = null; // { nummer, titel }: Die Aufnahme-Seite hängt gerade an dieses Dokument an
  var liest = {}; // "Nummer#n": wird gerade gelesen
  var nachzeichnen = null; // zeichnet die offene Detailansicht neu und behält Eingaben

  function setzeAnhang(ziel) {
    anhangAn = ziel;
    $('anhangBox').hidden = !ziel;
    $('digitalZeile').hidden = !!ziel;
    $('neuKopf').textContent = ziel ? 'Seiten oder Dokument anhängen' : 'Dokument aufnehmen';
    $('anhangBox').innerHTML = ziel ? '<strong>Kommt zu ' + esc(ziel.nummer) + '</strong><p class="meta">' + esc(ziel.titel) + '. Alles, was du jetzt aufnimmst, läuft unter dieser Nummer.</p>' +
      '<button class="neben" id="anhangAus">Doch ein neues Dokument</button>' : '';
    if (ziel) $('anhangAus').onclick = function() { if (!laedtHoch) setzeAnhang(null); };
    zeigeSeiten();
  }

  function nachtragNeu(nr, d) {
    detailSpeicher = {}; suchSpeicher = {};
    detailSpeicher[nr] = d;
    geaendert = true;
    if (offeneNr === nr && nachzeichnen) nachzeichnen(d, true);
    else if (offeneNr === null) { geaendert = false; aktualisiere(); }
  }

  function leseNachtraege(nr, liste) {
    liste.forEach(function(n) { liest[nr + '#' + n] = true; });
    liste.reduce(function(p, n) {
      return p.then(function() {
        return new Promise(function(weiter) {
          var ende = function() { delete liest[nr + '#' + n]; weiter(); };
          ruf('apiNachtragLesen', [nr, n], function(d) { ende(); nachtragNeu(nr, d); }, function(e) {
            ende();
            if (offeneNr !== nr || !detailSpeicher[nr]) return;
            if (nachzeichnen) nachzeichnen(detailSpeicher[nr], true);
            melde($('nMeldung'), 'Nachtrag ' + n + ' liegt sicher bei ' + nr + ', ließ sich aber noch nicht lesen: ' + text(e), true);
          });
        });
      });
    }, Promise.resolve());
  }

  function nachtragKasten(d) {
    var knopf = function(x, art, ja, t) { return '<button class="neben klein" data-vorschlag="' + art + '" data-n="' + x.n + '" data-ja="' + (ja ? 1 : '') + '">' + t + '</button>'; };
    return '<div class="box" id="nachtraege"><strong>Weitere Seiten und Dokumente</strong>' + d.nachtraege.map(function(x) {
      var v = x.vorschlag || {}, laeuft = liest[d.nummer + '#' + x.n];
      return '<div class="reihe umbruch"><a class="text" href="https://drive.google.com/file/d/' + esc(x.id) + '/view" target="_blank" rel="noopener">' + esc(x.titel || 'Nachtrag ' + x.n) +
        '<div class="meta">Nachtrag ' + x.n + ', angehängt am ' + esc(datumDe(x.am)) + (x.schlecht ? ', schlecht lesbar' : '') + '</div></a>' +
        '<div class="knoepfe rechtsbuendig">' + (x.gelesen ? '' : laeuft ? '<span class="meta">Claude liest …</span>' : '<button class="neben klein" data-lies="' + x.n + '">Text lesen</button>') +
        (laeuft ? '' : '<button class="neben klein" data-nweg="' + x.n + '">Entfernen</button>') + '</div></div>' + (laeuft ? LADEBALKEN : '') +
        (v.frist ? '<p>Neue Frist: <strong>' + esc(datumDe(v.frist.frist)) + '</strong>' + (v.frist.fristText ? ', ' + esc(v.frist.fristText) : '') + '. ' +
          (d.frist ? 'Bisher ' + esc(datumDe(d.frist)) + (d.fristText ? ', ' + esc(d.fristText) : '') + '. ' : '') + 'Übernehmen?</p><div class="knoepfe">' + knopf(x, 'frist', 1, 'Ja, übernehmen') + knopf(x, 'frist', 0, 'Nein') + '</div>' : '') +
        (v.kuendigung ? '<p>Kündigen bis: <strong>' + esc(datumDe(v.kuendigung.kuendigenBis)) + '</strong>. ' + (d.kuendigenBis ? 'Bisher ' + esc(datumDe(d.kuendigenBis)) + '. ' : '') +
          'Übernehmen?</p><div class="knoepfe">' + knopf(x, 'kuendigung', 1, 'Ja, übernehmen') + knopf(x, 'kuendigung', 0, 'Nein') + '</div>' : '') +
        (v.unklar ? '<p>Hier stand kein gültiges Datum. ' + esc(v.unklar) + '. Bitte sieh nach und trage es unter „Bearbeiten“ ein, falls nötig.</p><div class="knoepfe">' + knopf(x, 'unklar', 0, 'Erledigt') + '</div>' : '');
    }).join('') + (d.nachtraege.length ? '<p class="meta">' + (d.vonPapier ? 'Schreib ' + esc(d.nummer) + ' auch auf die neuen Blätter und leg sie zum Original: ' + esc(d.ablageort) + '.'
      : 'Dieses Dokument ist nur digital. Hebst du neue Blätter auf, schreib ' + esc(d.nummer) + ' darauf und ändere den Ablageort unter „Bearbeiten“.') + '</p>' : '') +
      '<button class="neben" id="anhaengen">Seiten oder Dokument anhängen</button><div class="meldung" id="nMeldung" role="status"></div></div>';
  }

  function frageNachtragWeg(d, x) {
    var weg = function(wohin) {
      return function(fertig, fehler) {
        ruf('apiNachtragWeg', [d.nummer, x.n, wohin], function(neu) {
          fertig();
          nachtragNeu(d.nummer, neu);
          if (offeneNr === d.nummer) melde($('nMeldung'), wohin === 'eigene' ? 'Liegt im Eingang und bekommt beim nächsten Prüfen eine eigene Nummer.' : 'Entfernt. Die Datei liegt 30 Tage im Papierkorb von Google Drive.');
        }, fehler);
      };
    };
    frage('Nachtrag ' + x.n + ' von ' + d.nummer + ' entfernen?', '<p>' + esc(x.titel || 'Noch nicht gelesen') + '</p><p class="meta">Gehört er zu keinem anderen Dokument, kann er eine eigene Nummer bekommen. Sonst kommt die Datei in den Papierkorb von Google Drive.</p>',
      [['Eigene Nummer geben', weg('eigene')], ['In den Papierkorb', weg('papierkorb')]]);
  }

  // ---- Übersicht ----
  function inTagen(iso, tage) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + tage); return d.toISOString().slice(0, 10); }
  var MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

  function zeigeUebersicht(d) {
    var u = d.uebersicht, bald = d.naechste.filter(function(k) { return k.frist <= inTagen(u.heute, 7); }).length;
    var kachel = function(zahl, t, rot, ziel) { return '<button class="kachel' + (rot ? ' rot' : '') + '" ' + ziel + '><b>' + zahl + '</b>' + t + '</button>'; };
    var wann = function(iso) { return iso === u.heute ? 'heute' : iso === inTagen(u.heute, -1) ? 'gestern' : iso === inTagen(u.heute, 1) ? 'morgen' : datumDe(iso); };
    var box = function(titel, inhalt) { return klappKasten('s-start', titel, '', inhalt); };
    var reihe = function(k, rechts) { return '<div class="reihe">' + auf(k) + '<span class="rechts">' + rechts + '</span></div>'; };
    var alleKuend = $('kuendMehr') && $('kuendMehr').open;
    var kuend = function(k) {
      var knapp = k.naechsteKuendigung <= inTagen(u.heute, 30);
      return '<div class="reihe">' + auf(k, k.kuendigungsregel ? '<div class="meta">' + esc(k.kuendigungsregel) + '</div>' : '') +
        '<span class="rechts' + (knapp ? ' fehler' : '') + '">bis ' + esc(datumDe(k.naechsteKuendigung)) + '</span></div>';
    };
    var tt = Math.max.apply(null, u.monate.map(function(m) { return m.anzahl; }).concat(1));
    var kt = u.kategorien.length ? u.kategorien[0].anzahl : 1;
    var links = box('Als Nächstes', d.naechste.length ? d.naechste.slice(0, 5).map(function(k) { return reihe(k, esc(wann(k.frist))); }).join('') : '<p class="meta">Keine offenen Fristen.</p>') +
      box('Nächste Kündigungsfristen', u.kuendigungen.length
        ? u.kuendigungen.slice(0, 5).map(kuend).join('') +
          (u.kuendigungen.length > 5 ? '<details id="kuendMehr"' + (alleKuend ? ' open' : '') + '><summary>Alle ' + u.kuendigungen.length + ' zeigen</summary>' + u.kuendigungen.slice(5).map(kuend).join('') + '</details>' : '') +
          '<p class="meta" style="margin-bottom:0">Aus deinen Dokumenten gelesen oder berechnet. Bitte vor einer Kündigung im Vertrag prüfen.</p>'
        : '<p class="meta">Noch keine gefunden. Du kannst sie bei jedem Dokument unter „Bearbeiten“ eintragen.</p>') +
      box('Neueste Dokumente', u.neueste.length ? u.neueste.map(function(k) { return reihe(k, esc(wann(k.eingangAm))); }).join('') : '<p class="meta">Noch keine Dokumente.</p>') +
      box('Meine Suchen', u.suchen.length ? '<div class="chips">' + u.suchen.map(function(s, n) { return '<button class="chip" data-suche="' + n + '">' + esc(s.name) + '</button>'; }).join('') + '</div>'
        : '<p class="meta">Unter „Suchen“ kannst du mit „Suche merken“ häufige Suchen hier ablegen.</p>');
    var bestand = '<div><div class="kacheln drei">' + kachel(u.anzahl, 'Dokumente', false, 'data-filter="{}"') + kachel(u.papier, 'auf Papier', false, 'data-filter="{&quot;ort&quot;:&quot;papier&quot;}"') +
        kachel(u.digital, 'nur digital', false, 'data-filter="{&quot;ort&quot;:&quot;digital&quot;}"') + '</div></div>';
    var rechts = box(u.fach.name, '<div class="fuell"><i style="width:' + Math.min(100, u.fach.belegt / u.fach.groesse * 100) + '%"></i></div><div class="meta">' +
        u.fach.belegt + ' von ' + u.fach.groesse + ' Nummern vergeben, davon ' + u.fach.papier + ' auf Papier</div>') +
      box('Dokumente pro Monat', '<div class="monate">' + u.monate.map(function(m) {
        return '<div>' + m.anzahl + '<i style="height:' + Math.max(2, Math.round(m.anzahl / tt * 90)) + 'px"></i>' + MONATE[+m.monat.slice(5) - 1] + '</div>'; }).join('') + '</div><p class="meta" style="margin-bottom:0">Es zählt das Datum auf dem Dokument.</p>') +
      box('Nach Kategorie', u.kategorien.map(function(k) {
        return '<button class="balken" data-filter="' + esc(JSON.stringify({ kategorie: k.name })) + '"><span>' + esc(k.name) + '</span><i style="width:' + k.anzahl / kt * 100 + '%"></i><b>' + k.anzahl + '</b></button>'; }).join(''));
    var fragenZahl = d.pruefen.length + d.datum.length + d.nachtraege.length + d.mailFragen.length;
    var vorher = Array.prototype.map.call(document.querySelectorAll('#s-start > .kacheln b'), function(b) { return b.textContent; });
    $('s-start').innerHTML = '<div class="kacheln">' +
      kachel(d.ueberfaellig.length, 'überfällig', d.ueberfaellig.length > 0, 'data-zu="zutun"') + kachel(bald, bald === 1 ? 'Frist in 7 Tagen' : 'Fristen in 7 Tagen', false, 'data-zu="zutun"') +
      kachel(d.papier.length, d.papier.length === 1 ? 'Nummer aufs Papier' : 'Nummern aufs Papier', false, 'data-zu="zutun"') + kachel(d.wartend, d.wartend === 1 ? 'wartet im Eingang' : 'warten im Eingang', false, 'data-zu="zutun"') + '</div>' + bestand +
      (d.fehler.length + fragenZahl ? '<button class="neben" style="margin:0 0 10px" data-zu="zutun">' + (fragenZahl ? fragenZahl + (fragenZahl === 1 ? ' Frage' : ' Fragen') + ' an dich' : '') +
        (fragenZahl && d.fehler.length ? ', ' : '') + (d.fehler.length ? d.fehler.length + ' fehlgeschlagen' : '') + '</button>' : '') +
      ALLE_KLAPP + '<div class="spalten"><div>' + links + '</div><div>' + rechts + '</div></div>';
    zahlenFedern(vorher);
  }

  $('s-start').onclick = function(ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.getAttribute('data-nr')) oeffne(b.getAttribute('data-nr'));
    else if (b.getAttribute('data-zu')) wechsle(b.getAttribute('data-zu'));
    else if (b.getAttribute('data-suche')) sucheMit(zuTunDaten.uebersicht.suchen[+b.getAttribute('data-suche')].filter, zuTunDaten.uebersicht.suchen[+b.getAttribute('data-suche')].name);
    // Die Zahlen zählen auch ersetzte und ungültige Dokumente mit
    else if (b.getAttribute('data-filter')) sucheMit(Object.assign({ alle: true }, JSON.parse(b.getAttribute('data-filter'))));
  };

  /** Öffnet die Suche mit genau diesen Filtern. name: gemerkte Suche, lässt sich dann entfernen. */
  function sucheMit(f, name) {
    Object.keys(zustand).forEach(function(k) { zustand[k] = f[k] || (k === 'alle' || k === 'nurFristen' ? false : ''); });
    $('q').value = zustand.q;
    [['kategorie', 'kategorie'], ['jahr', 'jahr']].concat(Object.keys(FILTER).map(function(k) { return [k, FILTER[k]]; })).forEach(function(p) { $(p[0]).value = zustand[p[1]]; });
    $('chipFristen').classList.toggle('an', zustand.nurFristen);
    $('chipAlle').classList.toggle('an', zustand.alle);
    zeigeSort();
    filterZeichen();
    wechsle('suche');
    merkeName(name || '');
  }

  var gemerkt = '', gemerktFilter = '';
  function merkeName(name) {
    gemerkt = name;
    gemerktFilter = JSON.stringify(zustand);
    $('merkBox').hidden = true;
    $('chipMerken').textContent = name ? '„' + name + '“ entfernen' : 'Suche merken';
  }
  $('chipMerken').onclick = function() {
    var b = this, name = gemerkt;
    if (!name) { $('merkBox').hidden = !$('merkBox').hidden; if (!$('merkBox').hidden) $('merkName').focus(); return; }
    b.disabled = true;
    ruf('apiSucheLoeschen', [name], function(liste) { b.disabled = false; zuTunDaten.uebersicht.suchen = liste; merkeName(''); }, function(e) { b.disabled = false; zeigeFehler(e); });
  };
  $('merkSpeichern').onclick = function() {
    var b = this, name = $('merkName').value.trim();
    b.disabled = true;
    ruf('apiSucheMerken', [name, zustand], function(liste) {
      b.disabled = false;
      zuTunDaten.uebersicht.suchen = liste;
      zeigeZuTun();
      $('merkName').value = '';
      melde($('merkMeldung'), '');
      merkeName(name);
    }, function(e) { b.disabled = false; melde($('merkMeldung'), text(e), true); });
  };

  function knopf(k, antwort, t) {
    return '<button class="neben klein" data-frage="' + esc(k.nummer) + '" data-antwort="' + antwort + '">' + esc(t) + '</button>';
  }

  function ztFehler(e) {
    melde($('pruefMeldung'), 'Nicht gespeichert: ' + text(e), true);
    nachOben();
    ladeZuTun();
  }

  /** Nimmt den Eintrag sofort aus der Liste und speichert im Hintergrund. */
  function ztWeg(listen, nummer, name, args, danach) {
    zuTunZaehler++; // eine Antwort mit altem Stand verwerfen
    listen.forEach(function(l) { zuTunDaten[l] = zuTunDaten[l].filter(function(k) { return k.nummer !== nummer; }); });
    delete detailSpeicher[nummer];
    suchSpeicher = {};
    zeigeZuTun();
    ruf(name, args, danach || function() {}, ztFehler);
  }

  // Schnell hintereinander gesetzte Haken werden gesammelt gespeichert
  var papierWartet = [], papierUnterwegs = [];
  function hakeAb(nummern) {
    papierWartet = papierWartet.concat(nummern);
    nummern.forEach(function(n) { delete detailSpeicher[n]; });
    zeigeZuTun();
    sendeHaken();
  }
  function sendeHaken() {
    if (papierUnterwegs.length || !papierWartet.length) return;
    papierUnterwegs = papierWartet;
    papierWartet = [];
    ruf('apiAufPapier', [papierUnterwegs], function() {
      zuTunZaehler++;
      zuTunDaten.papier = zuTunDaten.papier.filter(function(k) { return papierUnterwegs.indexOf(k.nummer) < 0; });
      papierUnterwegs = [];
      sendeHaken();
    }, function(e) { papierUnterwegs = []; ztFehler(e); sendeHaken(); });
  }

  $('zuTun').onclick = function(ev) {
    var b = ev.target.closest('button, input');
    if (!b) return;
    var a = function(n) { return b.getAttribute('data-' + n); };
    if (a('nr')) oeffne(a('nr'));
    else if (a('termin')) {
      var liste = a('art') === 'frist' ? zuTunDaten.naechste : zuTunDaten.uebersicht.kuendigungen;
      frageTermin(liste.filter(function(k) { return k.nummer === a('termin'); })[0], a('art'), function(neu) {
        ladeZuTun();
        melde($('pruefMeldung'), neu.nummer + ' steht jetzt im Kalender „PaperDarko Fristen“.');
      });
    }
    else if (a('tut')) {
      b.disabled = true;
      detailSpeicher = {};
      ruf('apiTermin', [a('termnr'), a('art'), a('tut')], ladeZuTun, ztFehler);
    }
    else if (a('erledigt')) {
      var imKalender = zuTunDaten.naechste.concat(zuTunDaten.ueberfaellig).some(function(k) { return k.nummer === a('erledigt') && k.termine.frist && k.termine.frist.lage !== 'anbieten'; });
      // Steht die Frist im Kalender, kommt danach die Frage, ob der Termin weg soll
      mitAbgang(b, function() { ztWeg(['naechste', 'ueberfaellig'], a('erledigt'), 'apiSpeichern', [a('erledigt'), { fristErledigt: true }], imKalender && ladeZuTun); });
    }
    else if (a('papier')) mitAbgang(b, function() { hakeAb([a('papier')]); });
    else if (a('aussortiert')) mitAbgang(b, function() { ztWeg(['aussortieren', 'papier'], a('aussortiert'), 'apiSpeichern', [a('aussortiert'), { ablageort: 'nur digital' }]); });
    else if (a('datum')) mitAbgang(b, function() { ztWeg(['datum'], a('lesbar'), 'apiSpeichern', [a('lesbar'), { datumOk: true }]); });
    else if (a('lesbar')) mitAbgang(b, function() { ztWeg(['schlecht'], a('lesbar'), 'apiSpeichern', [a('lesbar'), { lesbarkeitOk: true }]); });
    else if (a('mail')) {
      alle('#zuTun [data-mail]', function(x) { x.disabled = true; });
      ruf('apiMailFrage', [a('mail'), a('antwort')], function(erg) {
        meta.einstellungen.mailAbsender = erg.absender;
        ladeZuTun();
        melde($('pruefMeldung'), a('antwort') === 'nein' ? 'Nicht abgelegt. Die Mail bleibt in Gmail.' : 'Wird beim nächsten Prüfen des Eingangs abgelegt.');
      }, ztFehler);
    }
    else if (a('frage') || a('erneut')) {
      b.disabled = true;
      detailSpeicher = {}; suchSpeicher = {};
      if (a('frage')) ruf('apiPruefen', [a('frage'), a('antwort')], ladeZuTun, ztFehler);
      else ruf('apiFehlerErneut', [a('erneut')], ladeZuTun, ztFehler);
    }
  };

  function jetztPruefen(knopf, meldung) {
    knopf.disabled = true;
    melde(meldung, 'Prüfe den Eingang. Einen Moment …');
    ruf('apiJetztPruefen', [], function(erg) {
      knopf.disabled = false;
      melde(meldung, erg.belegt ? 'Es läuft gerade schon eine Prüfung. Bitte in einer Minute nochmal schauen.'
        : erg.neu.length ? 'Neu: ' + erg.neu.map(function(k) { return k.nummer + ' ' + k.titel; }).join(', ')
        : 'Nichts Neues abgelegt.');
      if (!erg.belegt && erg.neu.length) froh();
      ruf('apiStart', [], uebernehmeMeta, function() {});
      aktualisiere();
    }, function(e) { knopf.disabled = false; melde(meldung, 'Fehler: ' + text(e), true); });
  }
  $('pruefen').onclick = function() { jetztPruefen(this, $('pruefMeldung')); };

  // ---- Suche ----
  var suchSpeicher = {};
  function suchen() {
    if (gemerkt && JSON.stringify(zustand) !== gemerktFilter) merkeName('');
    var meineNr = ++suchZaehler, schluessel = JSON.stringify(zustand);
    // Schon einmal gesucht: sofort zeigen und im Hintergrund auffrischen
    if (suchSpeicher[schluessel]) zeigeListe(suchSpeicher[schluessel]);
    else zeigeLaden($('info'), 'Suche …');
    ruf('apiSuchen', [zustand], function(erg) {
      var gleich = JSON.stringify(erg) === JSON.stringify(suchSpeicher[schluessel]);
      suchSpeicher[schluessel] = erg;
      if (meineNr !== suchZaehler || gleich) return; // eine neuere Suche läuft schon
      zeigeListe(erg);
    }, function(e) { if (meineNr === suchZaehler) zeigeFehler(e); });
  }

  function zeigeListe(erg) {
    var t = erg.anzahl === 1 ? '1 Treffer' : erg.anzahl + ' Treffer';
    if (erg.anzahl > erg.treffer.length) t += ' (die ersten ' + erg.treffer.length + ' werden gezeigt)';
    $('info').textContent = erg.anzahl ? t : 'Nichts gefunden.';
    $('zipTreffer').hidden = !erg.anzahl;
    $('zipTreffer').textContent = erg.anzahl === 1 ? 'Treffer auf diesem Gerät speichern' : 'Alle ' + erg.anzahl + ' auf diesem Gerät speichern';
    $('liste').innerHTML = erg.treffer.map(function(d) {
      bekannt[d.nummer] = d;
      return '<div class="karte' + (d.status && d.status !== 'aktiv' ? ' inaktiv' : '') + '" data-nr="' + esc(d.nummer) + '" tabindex="0">' +
        '<div class="zeile1"><span class="nr">' + esc(d.nummer) + '</span><span class="kat">' + esc(d.kategorie) + '</span></div>' +
        '<div class="titel">' + esc(d.titel) + '</div>' +
        '<div class="meta">' + esc(d.absender) + (d.dokumentdatum ? ' · ' + esc(datumDe(d.dokumentdatum)) : '') +
          (d.betrag ? ' · ' + esc(d.betrag) : '') + '</div>' +
        '<div class="meta">' + esc(d.ablageort) + (d.status && d.status !== 'aktiv' ? ' · ' + esc(d.status) : '') + '</div>' +
        fristZeile(d) +
        (d.schnipsel ? '<div class="schnipsel">' + esc(d.schnipsel) + '</div>' : '') +
        '</div>';
    }).join('');
    nacheinander('#liste .karte');
  }

  function fristZeile(d) {
    if (!d.frist) return '';
    if (d.fristErledigt) return '<div class="fertig">Frist ' + esc(datumDe(d.frist)) + ' · erledigt</div>';
    if (d.ueberfaellig) return '<div class="frist spaet">Überfällig seit ' + esc(datumDe(d.frist)) + '</div>';
    return '<div class="frist">Frist: ' + esc(datumDe(d.frist)) + '</div>';
  }

  $('q').addEventListener('input', function() {
    zustand.q = this.value;
    clearTimeout(suchTimer);
    suchTimer = setTimeout(suchen, 300);
  });
  $('kategorie').onchange = function() { zustand.kategorie = this.value; suchen(); };
  $('jahr').onchange = function() { zustand.jahr = this.value; suchen(); };
  $('chipFristen').onclick = function() { zustand.nurFristen = !zustand.nurFristen; this.classList.toggle('an', zustand.nurFristen); zeigeSort(); suchen(); };
  // Je Feld: [Standard-Richtung, andere Richtung] mit Beschriftung
  var RICHTUNGEN = {
    nummer: [['ab', 'Höchste zuerst'], ['auf', 'Niedrigste zuerst']], datum: [['ab', 'Neueste zuerst'], ['auf', 'Älteste zuerst']],
    betrag: [['ab', 'Höchster zuerst'], ['auf', 'Niedrigster zuerst']], frist: [['auf', 'Früheste zuerst'], ['ab', 'Späteste zuerst']]
  };
  function zeigeSort() {
    var feld = zustand.sort || (zustand.nurFristen ? 'frist' : 'nummer'), r = RICHTUNGEN[feld] || [['auf', 'A bis Z'], ['ab', 'Z bis A']];
    $('sort').value = feld;
    $('richtung').innerHTML = r.map(function(x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
    $('richtung').value = zustand.richtung || r[0][0];
  }
  $('sort').onchange = function() { zustand.sort = this.value; zustand.richtung = ''; zeigeSort(); suchen(); };
  $('richtung').onchange = function() { zustand.sort = $('sort').value; zustand.richtung = this.value; suchen(); };
  zeigeSort();
  $('chipAlle').onclick = function() { zustand.alle = !zustand.alle; this.classList.toggle('an', zustand.alle); suchen(); };
  $('chipMehr').onclick = function() { $('mehrFilter').hidden = !$('mehrFilter').hidden; };
  var FILTER = { fDatumVon:'datumVon', fDatumBis:'datumBis', fBetragVon:'betragVon', fBetragBis:'betragBis', fAbsender:'absender', fOrt:'ort' };
  function filterZeichen() {
    var n = Object.keys(FILTER).filter(function(f) { return zustand[FILTER[f]]; }).length;
    $('chipMehr').textContent = 'Mehr Filter' + (n ? ' (' + n + ')' : '');
    $('chipMehr').classList.toggle('an', n > 0);
  }
  Object.keys(FILTER).forEach(function(f) {
    $(f).onchange = function() { zustand[FILTER[f]] = this.value; filterZeichen(); suchen(); };
  });
  $('filterLeeren').onclick = function() {
    Object.keys(FILTER).forEach(function(f) { zustand[FILTER[f]] = ''; $(f).value = ''; });
    filterZeichen(); suchen();
  };
  $('zipTreffer').onclick = function() { speichereDateien('Treffer speichern', JSON.parse(JSON.stringify(zustand))); };
  $('liste').onclick = function(ev) {
    var k = ev.target.closest('.karte');
    if (k) oeffne(k.getAttribute('data-nr'));
  };
  $('liste').onkeydown = function(ev) { if (ev.key === 'Enter') this.onclick(ev); };

  // ---- Detail ----
  var offeneNr = null; // welches Dokument gerade offen ist; Antworten zu anderen werden verworfen
  var geaendert = false;

  var bekannt = {};        // Kurzdaten aus den Listen, damit sofort etwas zu sehen ist
  var detailSpeicher = {}; // schon geladene Dokumente
  var bildSpeicher = {};   // schon geladene Vorschaubilder
  var ungespeichert = function() { return false; };

  // ---- Zwei Spalten auf breiten Fenstern ----
  var BREIT = window.matchMedia('(min-width:1100px)');
  function istDoppelt() { return document.documentElement.classList.contains('doppelt'); }
  /** Seite an den Anfang. Mit zwei Spalten scrollt der body, sonst das Fenster. */
  function nachOben() { window.scrollTo(0, 0); document.body.scrollTop = 0; }
  /** Nach jedem Öffnen und Schließen: Spalten an oder aus, das offene Dokument links markieren */
  function ordneSpalten() {
    var an = offeneNr !== null && BREIT.matches;
    if (an !== istDoppelt()) {
      var y = an ? window.scrollY : document.body.scrollTop;
      document.documentElement.classList.toggle('doppelt', an);
      (an ? document.body : document.documentElement).scrollTop = y;
      zeigeMarke();
    }
    var wahl = '[data-nr="' + String(offeneNr).replace(/[^\w-]/g, '') + '"]';
    $('offenStil').textContent = an ? 'main .karte' + wahl + ', main .reihe:has(' + wahl + ') { box-shadow:inset 5px 0 0 var(--akzent); scroll-margin:130px 0 90px; } main .reihe:has(' + wahl + ') { padding-left:14px; }' : '';
    var z = an && document.querySelector('section:not([hidden]) ' + wahl);
    if (z) z.scrollIntoView({ block: 'nearest' });
  }
  BREIT.addEventListener('change', function() { if ($('offenStil')) ordneSpalten(); });

  /** Beide Spalten zeigen dasselbe Dokument: Was die eine ändert, zeichnet auch die andere neu. */
  function gleicheAb(name) {
    if (!istDoppelt()) return;
    if (geaendert) { geaendert = false; aktualisiere(); return; }
    if (!/^api(Speichern|AufPapier|Termin|Pruefen|HelferAusfuehren|HelferZurueck|SicherungZurueckholen)$/.test(name)) return;
    var nr = offeneNr;
    ruf('apiDetail', [nr], function(d) {
      if (offeneNr !== nr || JSON.stringify(d) === JSON.stringify(detailSpeicher[nr])) return;
      detailSpeicher[nr] = d;
      if (nachzeichnen) nachzeichnen(d, true);
    }, function() {});
  }

  /** Links ein anderes Dokument gewählt, rechts steht noch Ungespeichertes: erst fragen */
  function schuetzeEingaben(ev) {
    if (!istDoppelt() || !ungespeichert() || (ev.type === 'keydown' && ev.key !== 'Enter')) return;
    var b = ev.target.closest('main [data-nr]');
    if (!b) return;
    ev.stopPropagation();
    ev.preventDefault();
    var nr = b.getAttribute('data-nr');
    if (nr === offeneNr) return;
    frage('Änderungen verwerfen?', '<p>Bei ' + esc(offeneNr) + ' hast du etwas geändert und noch nicht gespeichert.</p>', [['Verwerfen und ' + nr + ' öffnen', function(fertig) { fertig(); oeffne(nr); }]]);
  }
  document.addEventListener('click', schuetzeEingaben, true);
  document.addEventListener('keydown', schuetzeEingaben, true);

  function oeffne(nr) {
    offeneNr = nr;
    ungespeichert = function() { return false; };
    $('dNr').textContent = nr;
    $('detail').hidden = false;
    $('detail').scrollTop = 0;
    ordneSpalten();
    var alt = detailSpeicher[nr], k = bekannt[nr];
    if (alt) zeigeDetail(alt);
    else $('dInhalt').innerHTML = '<div id="vorschau">' + VORSCHAU_LAEDT + '</div>' + (k
      ? '<div class="box"><div class="titel" style="font-size:1.1rem">' + esc(k.titel) + '</div><p class="meta" style="margin:6px 0 10px">' + esc(k.zusammenfassung) +
        '</p><dl>' + zeile('Absender', k.absender) + zeile('Datum', datumDe(k.dokumentdatum)) + zeile('Betrag', k.betrag) + zeile('Ablageort', k.ablageort) + '</dl></div>' : '') +
      '<div class="info">Lade den Rest …' + LADEBALKEN + '</div>';
    ladeVorschau(nr);
    ruf('apiDetail', [nr], function(d) {
      if (offeneNr !== nr) { detailSpeicher[nr] = d; return; }
      if (Object.keys(d.termine).some(function(art) { return d.termine[art].lage !== 'anbieten'; })) {
        // Termin von Hand im Kalender gelöscht? Dann neu zeigen
        ruf('apiTerminPruefen', [nr], function(weg) {
          if (!weg) return;
          delete detailSpeicher[nr];
          geaendert = true;
          if (offeneNr === nr && !ungespeichert()) oeffne(nr);
        }, function() {});
      }
      if (alt && (ungespeichert() || detailSpeicher[nr] !== alt || JSON.stringify(alt) === JSON.stringify(d))) return;
      detailSpeicher[nr] = d;
      zeigeDetail(d);
    }, function(e) {
      if (offeneNr !== nr || alt) return;
      $('dInhalt').innerHTML = '<div class="box"><p class="fehler">Das Dokument konnte nicht geladen werden: ' + esc(text(e)) +
        '</p><button class="haupt" id="nochmal">Nochmal versuchen</button></div>';
      $('nochmal').onclick = function() { oeffne(nr); };
    });
  }

  var VORSCHAU_LAEDT = '<div class="info">Vorschau wird geladen …' + LADEBALKEN + '</div>';

  function zeigeVorschau(nr) {
    if (offeneNr !== nr || !$('vorschau') || !(nr in bildSpeicher)) return;
    $('vorschau').innerHTML = bildSpeicher[nr] ? '<img alt="Vorschau der ersten Seite" src="' + esc(bildSpeicher[nr]) + '">' : '';
  }

  function ladeVorschau(nr) {
    if (nr in bildSpeicher) { zeigeVorschau(nr); return; }
    ruf('apiVorschau', [nr], function(url) {
      bildSpeicher[nr] = /^data:image\//.test(url) ? url : '';
      zeigeVorschau(nr);
    }, function() { if (offeneNr === nr && $('vorschau')) $('vorschau').innerHTML = ''; });
  }

  function schliesse() {
    offeneNr = null;
    $('detail').hidden = true;
    ordneSpalten();
    if (geaendert) { geaendert = false; aktualisiere(); }
  }
  $('zurueck').onclick = schliesse;
  document.addEventListener('keydown', function(ev) { if (ev.key !== 'Escape') return; if (terminOffen) terminZu(); else if (frageOffen) frageZu(); else if (offeneNr) schliesse(); });

  // ---- Zurück-Taste: schließt das oberste Fenster, statt PaperDarko zu verlassen ----
  // Jedes offene Fenster braucht einen Eintrag im Verlauf des Browsers. Schließt du es mit einem Knopf, bleibt der
  // Eintrag liegen und gilt für das nächste Fenster. Die Taste tut dann höchstens einmal nichts.
  var SCHICHTEN = ['zuschnitt', 'helfer', 'termin', 'frage', 'detail'], verlaufStelle = 0;
  function offeneSchichten() { return SCHICHTEN.filter(function(s) { return !$(s).hidden; }).length; }
  function schliesseOberste() {
    if (!$('zuschnitt').hidden) schliesseZuschnitt();
    else if (!$('helfer').hidden) helferZu();
    else if (terminOffen) terminZu();
    else if (frageOffen) frageZu();
    else if (offeneNr) schliesse();
  }
  function verlaufNachziehen() {
    while (verlaufStelle < offeneSchichten()) google.script.history.push({ stelle: ++verlaufStelle });
  }
  if (window.google && google.script && google.script.history) {
    google.script.history.setChangeHandler(function(ev) {
      var neu = ev && ev.state && ev.state.stelle || 0, zurueck = neu < verlaufStelle;
      verlaufStelle = neu;
      if (zurueck) schliesseOberste();
      verlaufNachziehen(); // ein Fenster, das gerade speichert, bleibt offen
    });
    SCHICHTEN.forEach(function(s) { new MutationObserver(verlaufNachziehen).observe($(s), { attributes: true, attributeFilter: ['hidden'] }); });
  }

  /** Bearbeitbare Felder: [Name für den Server, Beschriftung, Art] */
  var FELDER = [
    ['titel', 'Titel', 'text'], ['absender', 'Absender', 'text'], ['dokumentdatum', 'Dokumentdatum', 'date'], ['kategorie', 'Kategorie', 'kat'],
    ['betrag', 'Betrag', 'text'], ['frist', 'Frist', 'date'], ['fristText', 'Was ist zu tun', 'text'], ['referenznummern', 'Referenznummern', 'text'],
    ['schlagworte', 'Schlagworte', 'text'], ['zusammenfassung', 'Zusammenfassung', 'lang'], ['ablageort', 'Ablageort', 'ort'],
    ['kuendigenBis', 'Kündigen bis', 'date'], ['verlaengerung', 'Verlängert sich um (Monate)', 'text'], ['kuendigungsregel', 'Kündigungsregel', 'text'],
    ['status', 'Status', 'status'], ['notiz', 'Notiz', 'lang']
  ];

  function feld(f, d) {
    var id = 'e_' + f[0], wert = d[f[0]] || '', kopf = '<label for="' + id + '">' + f[1] + '</label>';
    if (f[2] === 'lang') return kopf + '<textarea id="' + id + '" rows="3">' + esc(wert) + '</textarea>';
    if (f[2] === 'status') return kopf + '<select id="' + id + '">' + optionen(meta.status, wert || 'aktiv') + '</select>';
    if (f[2] === 'ort') {
      var orte = meta.orte.slice();
      [d.eigenesFach, wert].forEach(function(o) { if (o && orte.indexOf(o) < 0) orte.push(o); });
      return kopf + '<select id="' + id + '">' + optionen(orte, wert) + '</select><p class="meta" style="margin:4px 0 0">Weitere Orte legst du unter „Mehr“ an.</p>';
    }
    if (f[2] === 'kat') {
      var k = meta.kategorien.indexOf(wert) < 0 ? [wert].concat(meta.kategorien) : meta.kategorien;
      return kopf + '<select id="' + id + '">' + optionen(k, wert) + '</select>';
    }
    return kopf + '<input type="' + f[2] + '" id="' + id + '" value="' + esc(wert) + '">';
  }

  /** Wie lange das Original auf Papier aufgehoben wird. Die Dauer zählt ab dem Jahr des Dokuments, immer bis zum 31.12. */
  function aufhebenKasten(d) {
    var jahr = +(/^\d{4}-/.test(d.dokumentdatum) ? d.dokumentdatum : d.nummer).slice(0, 4), b = d.aufhebenBis;
    var werte = [['', 'Nicht festgelegt']].concat([1, 2, 3, 5, 10].map(function(n) { return [jahr + n + '-12-31', n + (n === 1 ? ' Jahr' : ' Jahre') + ', bis 31.12.' + (jahr + n)]; }), [['immer', 'Immer']]);
    if (!werte.some(function(w) { return w[0] === b; })) werte.push([b, 'Bis ' + datumDe(b)]);
    werte.push(['anderes', 'Anderes Datum …']);
    var weg = b && b !== 'immer' && b < new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }); // sv-SE: JJJJ-MM-TT
    return '<div class="box">' + auswahl('aufheben', 'Original aufheben', werte, b) +
      '<div id="aufhebenAnders" hidden><label for="aufhebenDatum">Aufheben bis</label><input type="date" id="aufhebenDatum"><button class="neben" data-aufdatum>Datum speichern</button></div>' +
      (weg ? '<p class="meta">Das Papier kann weg. Die Datei bleibt in PaperDarko.</p><button class="neben" data-aussortiert>Papier ist aussortiert</button>'
        : '<p class="meta" style="margin-bottom:0">Danach steht es unter „To-Do“ zum Aussortieren. Die Datei bleibt in PaperDarko.</p>') +
      '<div class="meldung" id="aufhebenMeldung" role="status"></div></div>';
  }

  function zeigeDetail(d) {
    var html = '<div id="vorschau">' + VORSCHAU_LAEDT + '</div>';
    if (d.datei) html += '<a class="dateilink" href="' + esc(d.datei) + '" target="_blank" rel="noopener">Datei öffnen</a><button class="neben" id="zipEins" style="margin:0 0 12px">Auf diesem Gerät speichern</button>';
    html += '<div class="box"><div class="titel" style="font-size:1.1rem">' + esc(d.titel) + '</div>' +
      '<p class="meta" style="margin:6px 0 10px">' + esc(d.zusammenfassung) + '</p><dl>' +
      zeile('Kategorie', d.kategorie) + zeile('Absender', d.absender) + zeile('Datum', datumDe(d.dokumentdatum)) + zeile('Betrag', d.betrag) +
      zeile('Frist', d.frist ? datumDe(d.frist) + (d.fristText ? ': ' + d.fristText : '') : '') +
      zeile('Kündigen bis', d.naechsteKuendigung ? datumDe(d.naechsteKuendigung) + (d.naechsteKuendigung !== d.kuendigenBis ? ' (nach Verlängerung)' : '')
        : d.kuendigenBis ? datumDe(d.kuendigenBis) + (d.verlaengerung === '1' ? ', seitdem monatlich kündbar' : ' (vorbei)') : '') +
      zeile('Kündigung', d.kuendigungsregel) + zeile('Gekündigt am', datumDe(d.gekuendigtAm)) +
      zeile('Ablageort', d.ablageort) + zeile('Status', d.status) +
      zeile('Referenzen', d.referenznummern) + zeile('Schlagworte', d.schlagworte) + zeile('Notiz', d.notiz) +
      zeile('Eingang', d.eingangAm) + zeile('Lesbarkeit', d.lesbarkeit) + '</dl>' +
      (d.vonPapier ? '<label class="haken"><input type="checkbox" id="papierHaken"' + (d.aufPapier ? ' checked' : '') + '> Nummer steht auf dem Papier</label>' : '') +
      '</div>';

    if (d.frist) html += '<div class="box">' + (d.fristErledigt
      ? '<div class="fertig">Frist erledigt am ' + esc(datumDe(d.fristErledigt)) + '</div><button class="neben" id="fristKnopf">Wieder öffnen</button>'
      : fristZeile(d) + '<button class="haupt" id="fristKnopf">Frist als erledigt markieren</button>') + terminBox(d, 'frist') + '</div>';
    else if (d.termine.frist) html += '<div class="box">' + terminBox(d, 'frist') + '</div>';

    if (d.kuendigenBis || d.gekuendigtAm) html += '<div class="box"><p class="meta" style="margin:0">' + (d.gekuendigtAm ? 'Gekündigt am ' + esc(datumDe(d.gekuendigtAm)) + '.' : 'Vertrag gekündigt? Dann verschwindet er aus der Liste der Kündigungsfristen.') +
      '</p><button class="neben" id="kuendKnopf">' + (d.gekuendigtAm ? 'Doch nicht gekündigt' : 'Als gekündigt markieren') + '</button>' + terminBox(d, 'kuendigung') + '</div>';
    else if (d.termine.kuendigung) html += '<div class="box">' + terminBox(d, 'kuendigung') + '</div>';

    if (d.vonPapier) html += aufhebenKasten(d);
    html += nachtragKasten(d);
    html += '<div class="box"><strong>Gehört zusammen mit</strong>' + d.verknuepft.map(function(v) {
      return '<div class="reihe">' + auf(v, '<div class="meta">' + esc(v.kategorie) + (v.status && v.status !== 'aktiv' ? ' · ' + esc(v.status) : '') + '</div>') +
        '<button class="neben klein" data-loesen="' + esc(v.nummer) + '">Trennen</button></div>';
    }).join('') +
      '<label for="vNummer">Nummer des anderen Dokuments</label><input type="text" id="vNummer" placeholder="z. B. 2026-0012 oder 12">' +
      '<button class="neben" id="verbinden">Verbinden</button></div>';

    html += '<div class="meldung" id="aktionMeldung" role="status"></div>';
    html += '<div class="box"><details id="bearbeiten"><summary><strong>Bearbeiten</strong></summary>' + FELDER.map(function(f) { return feld(f, d); }).join('') +
      '<button class="haupt" id="speichern">Speichern</button><div class="meldung" id="meldung" role="status"></div></details></div>';
    if (d.volltext) html += '<div class="box"><details><summary>Volltext anzeigen</summary><pre>' + esc(d.volltext) + '</pre></details></div>';
    if (d.loeschbar) html += '<button class="neben" id="loeschen">Dokument löschen</button>';
    $('dInhalt').innerHTML = html;
    zeigeVorschau(d.nummer);
    if (d.datei) $('zipEins').onclick = function() { speichereDateien(d.nummer + ' speichern', { nummer: d.nummer }); };
    if (d.datei) $('vorschau').onclick = function(ev) { if (ev.target.tagName === 'IMG') window.open(d.datei, '_blank', 'noopener'); };

    var vorher = {};
    FELDER.forEach(function(f) { vorher[f[0]] = $('e_' + f[0]).value; });
    var offeneEingaben = function() {
      var aenderung = {};
      FELDER.forEach(function(f) { var w = $('e_' + f[0]).value; if (w !== vorher[f[0]]) aenderung[f[0]] = w; });
      return aenderung;
    };
    ungespeichert = function() { return Object.keys(offeneEingaben()).length > 0 || !!$('vNummer').value; };
    /** Zeigt den neuen Stand und behält noch nicht gespeicherte Eingaben. */
    var neuZeichnen = function(neu, behalten) {
      var offen = $('bearbeiten').open;
      var eingaben = behalten ? offeneEingaben() : {};
      zeigeDetail(neu);
      $('bearbeiten').open = offen;
      Object.keys(eingaben).forEach(function(k) { $('e_' + k).value = eingaben[k]; });
    };
    nachzeichnen = neuZeichnen;
    var tu = function(el, name, args, meldungId, behalten) {
      el.disabled = true;
      melde($(meldungId), 'Speichere …');
      ruf(name, args, function(neu) {
        geaendert = true;
        detailSpeicher = {}; // auch verknüpfte Dokumente können sich geändert haben
        detailSpeicher[d.nummer] = neu;
        if (offeneNr !== d.nummer) { if (offeneNr === null) { geaendert = false; aktualisiere(); } return; }
        neuZeichnen(neu, behalten);
        melde($(meldungId), 'Gespeichert.');
      }, function(e) {
        if (offeneNr !== d.nummer) return;
        el.disabled = false;
        if (el.type === 'checkbox') el.checked = !el.checked;
        melde($(meldungId), 'Fehler: ' + text(e), true);
      });
    };

    if (d.frist) $('fristKnopf').onclick = function() { tu(this, 'apiSpeichern', [d.nummer, { fristErledigt: !d.fristErledigt }], 'aktionMeldung', true); };
    if ($('kuendKnopf')) $('kuendKnopf').onclick = function() { tu(this, 'apiSpeichern', [d.nummer, { gekuendigt: !d.gekuendigtAm }], 'aktionMeldung', true); };
    alle('#dInhalt [data-tut]', function(b) { b.onclick = function() { tu(b, 'apiTermin', [d.nummer, b.getAttribute('data-art'), b.getAttribute('data-tut')], 'aktionMeldung', true); }; });
    alle('#dInhalt [data-termin]', function(b) {
      b.onclick = function() {
        frageTermin(d, b.getAttribute('data-art'), function(neu) {
          detailSpeicher[d.nummer] = neu;
          geaendert = true;
          if (offeneNr !== d.nummer) { if (offeneNr === null) { geaendert = false; aktualisiere(); } return; }
          neuZeichnen(neu, true);
          melde($('aktionMeldung'), 'Steht jetzt im Kalender „PaperDarko Fristen“.');
        });
      };
    });
    if (d.vonPapier) $('papierHaken').onchange = function() { tu(this, 'apiSpeichern', [d.nummer, { aufPapier: this.checked }], 'aktionMeldung', true); };
    if (d.vonPapier) {
      $('aufheben').onchange = function() {
        $('aufhebenAnders').hidden = this.value !== 'anderes';
        if (this.value !== 'anderes') tu(this, 'apiSpeichern', [d.nummer, { aufhebenBis: this.value }], 'aufhebenMeldung', true);
      };
      document.querySelector('[data-aufdatum]').onclick = function() {
        if (!$('aufhebenDatum').value) { melde($('aufhebenMeldung'), 'Bitte ein Datum wählen.', true); return; }
        tu(this, 'apiSpeichern', [d.nummer, { aufhebenBis: $('aufhebenDatum').value }], 'aufhebenMeldung', true);
      };
      var weg = document.querySelector('#dInhalt [data-aussortiert]');
      if (weg) weg.onclick = function() { tu(this, 'apiSpeichern', [d.nummer, { ablageort: 'nur digital' }], 'aktionMeldung', true); };
    }
    $('verbinden').onclick = function() {
      if (!$('vNummer').value.trim()) { melde($('aktionMeldung'), 'Bitte eine Nummer eingeben.', true); return; }
      tu(this, 'apiVerknuepfen', [d.nummer, $('vNummer').value, true], 'aktionMeldung', true);
    };
    if (d.loeschbar) $('loeschen').onclick = function() { frageLoeschen(d); };
    $('anhaengen').onclick = function() {
      if (ungespeichert()) { melde($('nMeldung'), 'Bitte speichere zuerst deine Änderungen unter „Bearbeiten“.', true); return; }
      if (laedtHoch) { melde($('nMeldung'), 'Es wird gerade noch etwas hochgeladen.', true); return; }
      schliesse();
      wechsle('neu');
      melde($('neuMeldung'), '');
      setzeAnhang({ nummer: d.nummer, titel: d.titel });
      nachOben();
    };
    var nachtrag = function(b, name) { var n = +b.getAttribute(name); return d.nachtraege.find(function(x) { return x.n === n; }); };
    alle('#nachtraege [data-lies]', function(b) { b.onclick = function() { leseNachtraege(d.nummer, [nachtrag(b, 'data-lies').n]); neuZeichnen(d, true); }; });
    alle('#nachtraege [data-nweg]', function(b) { b.onclick = function() { frageNachtragWeg(d, nachtrag(b, 'data-nweg')); }; });
    alle('#nachtraege [data-vorschlag]', function(b) {
      b.onclick = function() { tu(b, 'apiNachtragVorschlag', [d.nummer, nachtrag(b, 'data-n').n, b.getAttribute('data-vorschlag'), !!b.getAttribute('data-ja')], 'nMeldung', true); };
    });
    alle('[data-loesen]', function(b) { b.onclick = function() { tu(b, 'apiVerknuepfen', [d.nummer, b.getAttribute('data-loesen'), false], 'aktionMeldung', true); }; });
    alle('#dInhalt [data-nr]', function(b) { b.onclick = function() { oeffne(b.getAttribute('data-nr')); }; });
    $('speichern').onclick = function() {
      var aenderung = offeneEingaben();
      if (!Object.keys(aenderung).length) { melde($('meldung'), 'Nichts geändert.'); return; }
      tu(this, 'apiSpeichern', [d.nummer, aenderung], 'meldung', false);
    };
  }

  function zeile(name, wert) {
    return wert ? '<dt>' + esc(name) + '</dt><dd>' + esc(wert) + '</dd>' : '';
  }

  // ---- Aufnehmen ----
  var seitenBilder = [], pdfs = [], laedtHoch = false; // seitenBilder: siehe neueSeite

  $('scanKnopf').onclick = oeffneScanner;
  $('fotoKnopf').onclick = function() { $('kamera').click(); };
  $('dateiKnopf').onclick = function() { $('dateien').click(); };
  $('kamera').onchange = $('dateien').onchange = function() {
    var eingabe = this;
    nimmDateien(Array.prototype.slice.call(this.files)).then(function() { eingabe.value = ''; });
  };
  function nimmDateien(liste) {
    melde($('neuMeldung'), 'Bereite vor …');
    var fehler = [];
    return liste.reduce(function(p, f) {
      return p.then(function() {
        if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { pdfs.push(f); return; }
        return verkleinere(f).then(neueSeite).then(function(s) { seitenBilder.push(s); });
      }).catch(function() { fehler.push(f.name); });
    }, Promise.resolve()).then(function() {
      melde($('neuMeldung'), fehler.length ? 'Nicht lesbar: ' + fehler.join(', ') + '. Bitte als JPG oder PDF versuchen.' : '', fehler.length > 0);
      zeigeSeiten();
    });
  }

  // Dateien mit der Maus hineinziehen. Ohne preventDefault würde der Browser die Datei öffnen und PaperDarko verlassen.
  function ziehtDateien(ev) { return !!ev.dataTransfer && Array.prototype.indexOf.call(ev.dataTransfer.types || [], 'Files') >= 0; }
  function darfAblegen() { return seite === 'neu' && !laedtHoch && !offeneSchichten(); }
  var ziehTimer = null;
  document.addEventListener('dragover', function(ev) {
    if (!ziehtDateien(ev)) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = darfAblegen() ? 'copy' : 'none';
    $('ziehfeld').classList.toggle('an', darfAblegen());
    // dragover kommt laufend. Bleibt es aus, ist die Maus weg.
    clearTimeout(ziehTimer);
    ziehTimer = setTimeout(function() { $('ziehfeld').classList.remove('an'); }, 300);
  });
  document.addEventListener('drop', function(ev) {
    if (!ziehtDateien(ev)) return;
    ev.preventDefault();
    clearTimeout(ziehTimer);
    $('ziehfeld').classList.remove('an');
    if (darfAblegen()) nimmDateien(Array.prototype.slice.call(ev.dataTransfer.files));
  });

  /** Bild richtig herum drehen und auf höchstens 2200 Pixel verkleinern (reicht zum Lesen). */
  function verkleinere(datei) {
    return new Promise(function(ok, nein) {
      var url = URL.createObjectURL(datei), bild = new Image();
      bild.onerror = function() { URL.revokeObjectURL(url); nein(new Error('Bild nicht lesbar')); };
      bild.onload = function() {
        var f = Math.min(1, 2200 / Math.max(bild.naturalWidth, bild.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(bild.naturalWidth * f); c.height = Math.round(bild.naturalHeight * f);
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(bild, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c);
      };
      bild.src = url;
    });
  }

  // ---- Scanner: Blatt erkennen, gerade ziehen, aufhellen. Läuft nur auf deinem Gerät. ----
  function pixel(c) { return c.getContext('2d').getImageData(0, 0, c.width, c.height); }
  function abstand(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function flaeche(p) {
    for (var s = 0, i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; }
    return Math.abs(s) / 2;
  }
  function schnitt(a, b, c, d) {
    var x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], n = x1 * y2 - y1 * x2;
    if (Math.abs(n) < 1e-9) return null;
    var t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / n;
    return [a[0] + t * x1, a[1] + t * y1, t];
  }

  /** Äußere Umrandung (konvexe Hülle) von Punkten. */
  function huelle(p) {
    p.sort(function(a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var bau = function(l) {
      var h = [];
      l.forEach(function(q) {
        while (h.length > 1) {
          var a = h[h.length - 2], b = h[h.length - 1];
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
          h.pop();
        }
        h.push(q);
      });
      h.pop();
      return h;
    };
    return bau(p).concat(bau(p.slice().reverse()));
  }

  /** Verlängert Seiten der Hülle, bis nur noch vier Ecken übrig sind. */
  function viereck(h) {
    h = h.slice();
    while (h.length > 4) {
      var best = null;
      for (var i = 0; i < h.length; i++) {
        var n = h.length, a = h[(i + n - 1) % n], b = h[i], c = h[(i + 1) % n], d = h[(i + 2) % n], s = schnitt(a, b, d, c);
        if (!s || s[2] < 1 || (s[0] - c[0]) * (c[0] - d[0]) + (s[1] - c[1]) * (c[1] - d[1]) < 0) continue;
        var f = flaeche([b, s, c]);
        if (!best || f < best.f) best = { f: f, i: i, p: [s[0], s[1]] };
      }
      if (!best) return null;
      var j = (best.i + 1) % h.length;
      h[best.i] = best.p;
      h.splice(j, 1);
    }
    return h.length === 4 ? h : null;
  }

  /** Reihenfolge: oben links, oben rechts, unten rechts, unten links. */
  function ordne(q) {
    var mx = 0, my = 0;
    q.forEach(function(p) { mx += p[0] / 4; my += p[1] / 4; });
    q = q.slice().sort(function(a, b) { return Math.atan2(a[1] - my, a[0] - mx) - Math.atan2(b[1] - my, b[0] - mx); });
    var s = 0;
    q.forEach(function(p, i) { if (p[0] + p[1] < q[s][0] + q[s][1]) s = i; });
    return q.slice(s).concat(q.slice(0, s));
  }

  /** Sucht das Blatt im Foto. Ergebnis: vier Ecken (Anteile 0 bis 1) oder null. */
  function erkenneBlatt(bild) {
    var f = Math.min(1, 360 / Math.max(bild.width, bild.height)), w = Math.round(bild.width * f), h = Math.round(bild.height * f);
    var k = document.createElement('canvas');
    k.width = w; k.height = h;
    var g = k.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bild, 0, 0, w, h);
    var d = pixel(k).data, n = w * h, roh = new Float32Array(n), m = new Float32Array(n), x, y, i;
    for (i = 0; i < n; i++) roh[i] = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); // Papier ist in allen Farben hell
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { // weichzeichnen
      for (var s = 0, z = 0, dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += roh[yy * w + xx]; z++; }
      }
      m[y * w + x] = s / z;
    }
    // Beste Trennung zwischen hell und dunkel (Otsu)
    var hist = new Array(256).fill(0), summe = 0, wb = 0, sb = 0, best = -1, otsu = 128;
    for (i = 0; i < n; i++) { hist[m[i] | 0]++; summe += m[i] | 0; }
    for (i = 0; i < 256; i++) {
      wb += hist[i]; sb += i * hist[i];
      if (!wb || wb === n) continue;
      var v = wb * (n - wb) * Math.pow(sb / wb - (summe - sb) / (n - wb), 2);
      if (v > best) { best = v; otsu = i; }
    }
    var masken = [-25, -10, 5, 20, 35].map(function(t) {
      var a = new Uint8Array(n);
      for (var i = 0; i < n; i++) a[i] = m[i] > otsu + t ? 1 : 0;
      return { a: a, rand: 0 };
    });
    // Zweiter Weg über Kanten: alles, was vom Bildrand aus nicht erreichbar ist
    [10, 18, 30].forEach(function(t) {
      var kante = new Uint8Array(n), a = new Uint8Array(n).fill(1), stapel = [];
      for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
        var i = y * w + x;
        if (Math.abs(m[i + 1] - m[i - 1]) + Math.abs(m[i + w] - m[i - w]) > t) kante[i] = kante[i + 1] = kante[i + w] = 1;
      }
      var hin = function(i) { if (a[i] && !kante[i]) { a[i] = 0; stapel.push(i); } };
      for (var x2 = 0; x2 < w; x2++) { hin(x2); hin((h - 1) * w + x2); }
      for (var y2 = 0; y2 < h; y2++) { hin(y2 * w); hin(y2 * w + w - 1); }
      while (stapel.length) {
        var p = stapel.pop(), px = p % w;
        if (px > 0) hin(p - 1);
        if (px < w - 1) hin(p + 1);
        if (p >= w) hin(p - w);
        if (p < n - w) hin(p + w);
      }
      masken.push({ a: a, rand: 5 });
    });

    var ergebnis = null;
    masken.forEach(function(maske) {
      var teil = groesstesTeil(maske.a, w, h);
      if (!teil || teil.anzahl < n * 0.1) return;
      var hu = huelle(teil.rand), q = viereck(hu);
      if (!q) return;
      var fq = flaeche(q), fh = flaeche(hu);
      if (fq < n * 0.12 || fq > n * 0.97 || fh / fq < 0.88 || teil.anzahl / fh < 0.6) return;
      q = ordne(q);
      for (var i = 0; i < 4; i++) { // Winkel und Lage prüfen
        var a = q[(i + 3) % 4], b = q[i], c = q[(i + 1) % 4];
        var cos = ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / (abstand(a, b) * abstand(c, b));
        if (Math.abs(cos) > 0.6 || b[0] < -w * 0.08 || b[1] < -h * 0.08 || b[0] > w * 1.08 || b[1] > h * 1.08) return;
      }
      var kontrast = seitenKontrast(q, m, w, h);
      if (kontrast < 9) return;
      var wert = fh / fq * Math.min(1, teil.anzahl / fh + 0.15) * Math.min(1, 0.5 + kontrast / 60) * (0.75 + 0.25 * fq / n);
      if (!ergebnis || wert > ergebnis.wert) ergebnis = { wert: wert, q: q, rand: maske.rand };
    });
    if (!ergebnis) return null;
    var q = ergebnis.q, mx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, my = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    return q.map(function(p) { // etwas nach innen, damit kein Tisch am Rand bleibt
      var l = Math.hypot(p[0] - mx, p[1] - my), e = 1 - (1.2 + ergebnis.rand) / l;
      return [Math.max(0, Math.min(1, (mx + (p[0] - mx) * e + 0.5) / w)), Math.max(0, Math.min(1, (my + (p[1] - my) * e + 0.5) / h))];
    });
  }

  /** Größte zusammenhängende Fläche: Anzahl der Pixel und Randpunkte. */
  function groesstesTeil(a, w, h) {
    var n = w * h, nr = new Int32Array(n), best = null, zahl = 0;
    for (var s = 0; s < n; s++) {
      if (!a[s] || nr[s]) continue;
      var stapel = [s], anzahl = 0;
      nr[s] = ++zahl;
      while (stapel.length) {
        var p = stapel.pop(), x = p % w;
        anzahl++;
        [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w].forEach(function(q) {
          if (q >= 0 && q < n && a[q] && !nr[q]) { nr[q] = zahl; stapel.push(q); }
        });
      }
      if (!best || anzahl > best.anzahl) best = { anzahl: anzahl, nr: zahl };
    }
    if (!best) return null;
    best.rand = [];
    for (var y = 0; y < h; y++) { // je Zeile reichen der erste und der letzte Punkt
      var l = -1, r = -1;
      for (var x2 = 0; x2 < w; x2++) if (nr[y * w + x2] === best.nr) { if (l < 0) l = x2; r = x2; }
      if (l >= 0) { best.rand.push([l, y]); if (r > l) best.rand.push([r, y]); }
    }
    return best;
  }

  /** Wie deutlich sich das Blatt außen vom Untergrund abhebt. Die schwächste Seite zählt. */
  function seitenKontrast(q, m, w, h) {
    var mx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, my = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4, schwach = 255, gemessen = 0, dunkler = 0;
    for (var i = 0; i < 4; i++) {
      var a = q[i], b = q[(i + 1) % 4], l = abstand(a, b), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, werte = [];
      if ((mx - a[0]) * nx + (my - a[1]) * ny > 0) { nx = -nx; ny = -ny; }
      for (var t = 0.1; t < 0.95; t += 0.05) {
        var x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        var ax = Math.round(x + nx * 5), ay = Math.round(y + ny * 5), ix = Math.round(x - nx * 5), iy = Math.round(y - ny * 5);
        if (ax < 0 || ay < 0 || ax >= w || ay >= h || ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
        werte.push(m[iy * w + ix] - m[ay * w + ax]);
      }
      if (werte.length < 6) continue; // Seite liegt am Bildrand
      werte.sort(function(c, d) { return c - d; });
      gemessen++;
      var mitte = werte[werte.length >> 1];
      // Papier ist heller als der Untergrund. Nur eine Seite darf dunkler sein (farbiger Briefkopf),
      // sonst ist es bloß ein Textblock mitten auf dem Blatt.
      if (mitte < 0) dunkler++;
      schwach = Math.min(schwach, Math.abs(mitte));
    }
    return gemessen > 1 && dunkler < 2 && dunkler < gemessen / 2 ? schwach : 0;
  }

  /** Zieht das Viereck aus dem Foto gerade. ecken in Anteilen 0 bis 1. */
  function entzerre(bild, ecken) {
    var W = bild.width, H = bild.height, q = ecken.map(function(p) { return [p[0] * W, p[1] * H]; });
    var b = Math.round(Math.max(abstand(q[0], q[1]), abstand(q[3], q[2]))), h = Math.round(Math.max(abstand(q[0], q[3]), abstand(q[1], q[2])));
    var lang = Math.max(b, h) / Math.min(b, h);
    if (lang > 1.27 && lang < 1.56) { if (h > b) b = Math.round(h / 1.4142); else h = Math.round(b / 1.4142); } // DIN A4
    // Abbildung vom Rechteck auf das Viereck
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
    var nenner = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / nenner, k = (dx1 * sy - sx * dy1) / nenner;
    var a = x1 - x0 + g * x1, c = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
    var von = pixel(bild).data, aus = document.createElement('canvas');
    aus.width = b; aus.height = h;
    var ctx = aus.getContext('2d'), ziel = ctx.createImageData(b, h), t = ziel.data;
    for (var y = 0, o = 0; y < h; y++) {
      var v = (y + 0.5) / h;
      for (var x = 0; x < b; x++, o += 4) {
        var u = (x + 0.5) / b, z = g * u + k * v + 1;
        var px = Math.max(0, Math.min(W - 1.001, (a * u + c * v + x0) / z - 0.5)), py = Math.max(0, Math.min(H - 1.001, (d * u + e * v + y0) / z - 0.5));
        var ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy, i = (iy * W + ix) * 4, j = i + W * 4;
        for (var n = 0; n < 3; n++) {
          t[o + n] = (von[i + n] * (1 - fx) + von[i + 4 + n] * fx) * (1 - fy) + (von[j + n] * (1 - fx) + von[j + 4 + n] * fx) * fy;
        }
        t[o + 3] = 255;
      }
    }
    ctx.putImageData(ziel, 0, 0);
    return aus;
  }

  /** Rechnet Schatten heraus und macht das Papier weiß. art: "hell" (farbig) oder "sw". */
  function helleAuf(c, art) {
    var w = c.width, h = c.height, ctx = c.getContext('2d'), bild = pixel(c), d = bild.data;
    var R = Math.max(12, Math.round(Math.max(w, h) / 50)), gw = Math.ceil(w / R), gh = Math.ceil(h / R), hg = [0, 1, 2].map(function() { return new Float32Array(gw * gh); });
    for (var gy = 0; gy < gh; gy++) for (var gx = 0; gx < gw; gx++) {
      // Papierfarbe je Kästchen: Mittel der hellsten Punkte
      var punkte = [];
      for (var y = gy * R; y < Math.min(h, gy * R + R); y += 2) for (var x = gx * R; x < Math.min(w, gx * R + R); x += 2) {
        var i = (y * w + x) * 4;
        punkte.push([d[i] + d[i + 1] + d[i + 2], i]);
      }
      punkte.sort(function(a, b) { return b[0] - a[0]; });
      var z = Math.max(1, punkte.length >> 2), s = [0, 0, 0];
      for (var p = 0; p < z; p++) for (var n = 0; n < 3; n++) s[n] += d[punkte[p][1] + n];
      for (n = 0; n < 3; n++) hg[n][gy * gw + gx] = s[n] / z;
    }
    // Farbflächen und sehr dunkle Kästchen (Briefkopf, Bilder) sind kein Papier: aus der Umgebung ergänzen
    var hell = Array.prototype.slice.call(hg[1]).sort(function(a, b) { return a - b; })[Math.floor(gw * gh * 0.9)], fehlt = [], q;
    for (q = 0; q < gw * gh; q++) {
      var hoch = Math.max(hg[0][q], hg[1][q], hg[2][q]), tief = Math.min(hg[0][q], hg[1][q], hg[2][q]);
      fehlt.push(hoch < hell * 0.3 || (hoch - tief) / Math.max(1, hoch) > 0.42);
    }
    if (fehlt.filter(Boolean).length < gw * gh * 0.8) for (var offen = true; offen;) {
      offen = false;
      var naechste = fehlt.slice();
      for (q = 0; q < gw * gh; q++) if (fehlt[q]) {
        var nb = [q % gw ? q - 1 : -1, q % gw < gw - 1 ? q + 1 : -1, q - gw, q + gw].filter(function(k) { return k >= 0 && k < gw * gh && !fehlt[k]; });
        if (!nb.length) continue;
        hg.forEach(function(a) { a[q] = nb.reduce(function(sum, k) { return sum + a[k]; }, 0) / nb.length; });
        naechste[q] = false;
        offen = true;
      }
      fehlt = naechste;
    }
    // Text und kleine dunkle Stellen ausgleichen, dann glätten
    hg = hg.map(function(a) {
      var filter = function(a, r, f) {
        var o = new Float32Array(a.length);
        for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) {
          var l = [];
          for (var yy = Math.max(0, y - r); yy <= Math.min(gh - 1, y + r); yy++) for (var xx = Math.max(0, x - r); xx <= Math.min(gw - 1, x + r); xx++) l.push(a[yy * gw + xx]);
          o[y * gw + x] = f(l);
        }
        return o;
      };
      a = filter(a, 3, function(l) { l.sort(function(p, q) { return p - q; }); return l[Math.floor(l.length * 0.8)]; });
      return filter(a, 2, function(l) { return l.reduce(function(p, q) { return p + q; }, 0) / l.length; });
    });
    for (var y2 = 0, o = 0; y2 < h; y2++) {
      var fy = Math.max(0, Math.min(gh - 1, (y2 + 0.5) / R - 0.5)), iy = Math.min(gh - 1, fy | 0), jy = Math.min(gh - 1, iy + 1), ay = fy - iy;
      for (var x2 = 0; x2 < w; x2++, o += 4) {
        var fx = Math.max(0, Math.min(gw - 1, (x2 + 0.5) / R - 0.5)), ix = Math.min(gw - 1, fx | 0), jx = Math.min(gw - 1, ix + 1), ax = fx - ix, werte = [0, 0, 0];
        for (var m = 0; m < 3; m++) {
          var a = hg[m], b = (a[iy * gw + ix] * (1 - ax) + a[iy * gw + jx] * ax) * (1 - ay) + (a[jy * gw + ix] * (1 - ax) + a[jy * gw + jx] * ax) * ay;
          werte[m] = d[o + m] / Math.max(40, b);
        }
        if (art === 'sw') werte[0] = werte[1] = werte[2] = 0.3 * werte[0] + 0.59 * werte[1] + 0.11 * werte[2];
        for (m = 0; m < 3; m++) d[o + m] = Math.max(0, Math.min(255, (werte[m] - 0.12) / (art === 'sw' ? 0.72 : 0.8) * 255));
      }
    }
    ctx.putImageData(bild, 0, 0);
    return c;
  }

  function drehe(c, viertel) {
    if (!viertel) return c;
    var o = document.createElement('canvas'), quer = viertel % 2;
    o.width = quer ? c.height : c.width; o.height = quer ? c.width : c.height;
    var g = o.getContext('2d');
    g.translate(o.width / 2, o.height / 2);
    g.rotate(viertel * Math.PI / 2);
    g.drawImage(c, -c.width / 2, -c.height / 2);
    return o;
  }

  var GANZ = [[0, 0], [1, 0], [1, 1], [0, 1]];

  /** Eine Seite: foto (JPEG des ganzen Fotos), ecken, filter, drehung und das Ergebnis url, bytes, b, h. */
  function neueSeite(c) {
    var ecken = erkenneBlatt(c);
    return rechne({ foto: c.toDataURL('image/jpeg', 0.88), erkannt: !!ecken, ecken: ecken || GANZ, filter: 'hell', drehung: 0 }, c);
  }

  function rechne(s, c) {
    var o = s.ecken === GANZ ? kopiere(c) : entzerre(c, s.ecken);
    if (s.filter !== 'original') helleAuf(o, s.filter);
    o = drehe(o, s.drehung);
    s.url = o.toDataURL('image/jpeg', 0.82);
    var roh = atob(s.url.split(',')[1]);
    s.bytes = new Uint8Array(roh.length);
    for (var i = 0; i < roh.length; i++) s.bytes[i] = roh.charCodeAt(i);
    s.b = o.width; s.h = o.height;
    return s;
  }

  function kopiere(c) {
    var o = document.createElement('canvas');
    o.width = c.width; o.height = c.height;
    o.getContext('2d').drawImage(c, 0, 0);
    return o;
  }

  // ---- Live-Kamera mit automatischem Auslöser ----
  var SCAN_CSS = 'body{margin:0;background:#14181c;color:#e6eaee;font:16px/1.4 system-ui,sans-serif;height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden}' +
    '#lage{padding:12px 16px;text-align:center;min-height:2.8em;display:flex;align-items:center;justify-content:center;font-weight:600}' +
    '#sicht{flex:1;min-height:0;position:relative}video,svg{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}' +
    'polygon{fill:rgba(138,184,230,.2);stroke:#8ab8e6;stroke-width:3;vector-effect:non-scaling-stroke}polygon.still{fill:rgba(110,210,140,.3);stroke:#6ed28c}' +
    '#blitz{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .35s;pointer-events:none}' +
    '#leiste{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;padding:12px 16px 18px}' +
    'button{font:inherit;color:inherit;background:none;border:1px solid #5b6672;border-radius:10px;padding:10px 14px}button:disabled{opacity:.5}' +
    '#ausloeser{width:68px;height:68px;border-radius:50%;background:#fff;border:5px solid #8ab8e6;padding:0}' +
    '#fertig{justify-self:end;background:#8ab8e6;color:#10202f;border-color:#8ab8e6}#letzte{display:flex;gap:8px;align-items:center;font-size:.85rem}' +
    '#letzte img{height:60px;max-width:52px;object-fit:contain;background:#fff;border-radius:4px}#letzte button{padding:7px 9px}[hidden]{display:none!important}';

  var scanner = null; // { fenster, ende }: höchstens ein Kamerafenster, sonst blockieren sie sich gegenseitig
  function schliesseScanner() {
    if (!scanner) return;
    var s = scanner;
    scanner = null;
    try { if (s.ende) s.ende(); } catch (e) {}
    try { s.fenster.close(); } catch (e) {}
  }
  window.addEventListener('pagehide', schliesseScanner); // Web-App neu geladen oder geschlossen

  function oeffneScanner() {
    var m = $('neuMeldung'), w = null;
    melde(m, '');
    schliesseScanner();
    if (/ Claude\//.test(navigator.userAgent)) { melde(m, 'In der Claude-App ist die Kamera gesperrt. Bitte öffne die Web-App im Browser, am besten am Handy.', true); return; }
    try { w = PROBE_APP.kamerafenster(); } catch (e) {}
    if (!w) { melde(m, 'Der Browser hat das Kamerafenster blockiert. Bitte Pop-ups für diese Seite erlauben oder „Seite fotografieren“ nehmen.', true); return; }
    scanner = { fenster: w, ende: null };
    var seit = Date.now(), uhr = setInterval(function() {
      if (w.closed) { clearInterval(uhr); return; }
      var da = false;
      try { da = w.document.readyState === 'complete'; } catch (e) {}
      if (!da && Date.now() - seit < 10000) return;
      clearInterval(uhr);
      try { baueScanner(w); } catch (e) { w.close(); melde(m, 'Das Kamerafenster lässt sich nicht laden. Bitte „Seite fotografieren“ nehmen.', true); }
    }, 100);
  }

  function baueScanner(w) {
    var d = w.document;
    d.documentElement.lang = 'de';
    d.title = 'PaperDarko scannen';
    var kopf = function(name, inhalt) { var e = d.createElement(name); for (var k in inhalt) e[k] = inhalt[k]; d.head.appendChild(e); };
    kopf('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' });
    kopf('style', { textContent: SCAN_CSS });
    d.body.innerHTML = '<div id="lage" role="status">Kamera startet. Bitte den Zugriff erlauben.</div>' +
      '<div id="sicht"><video id="video" autoplay muted playsinline></video><svg id="rahmen"><polygon points=""></polygon></svg><div id="blitz"></div></div>' +
      '<div id="leiste"><div id="letzte"></div><button id="ausloeser" aria-label="Auslösen" disabled></button><button id="fertig">Fertig</button></div>';
    starteScanner(w);
  }

  function starteScanner(w) {
    var d = w.document, el = function(id) { return d.getElementById(id); }, video = el('video'), strom = null, fragt = false, zuEnde = false, arbeitet = false;
    var folge = null;   // { ecken, seit, zahl }: so lange liegt das Blatt schon ruhig
    var zuletzt = null; // Fingerabdruck der zuletzt aufgenommenen Seite
    var ab = 0, neue = []; // ab: frühestens dann wieder auslösen; neue: Seiten aus diesem Fenster
    var lage = function(t) { if (el('lage').textContent !== t) el('lage').textContent = t; };
    var warte = function(ms) { return new Promise(function(ok) { w.setTimeout(ok, ms); }); };

    /** Gibt die Kamera frei. */
    function halte() {
      if (strom) strom.getTracks().forEach(function(t) { t.onended = null; t.stop(); });
      strom = null;
      video.srcObject = null;
      folge = null;
      el('ausloeser').disabled = true;
    }
    function ende() {
      if (zuEnde) return;
      zuEnde = true;
      halte();
      lage('Fertig. Dieses Fenster kannst du schließen.');
      if (scanner && scanner.fenster === w) scanner = null;
      zeigeSeiten();
    }
    if (scanner && scanner.fenster === w) scanner.ende = ende;
    w.addEventListener('pagehide', ende);
    // Anderer Tab oder andere App: Kamera freigeben und beim Zurückkommen neu starten
    d.addEventListener('visibilitychange', function() {
      if (zuEnde) return;
      if (d.hidden) { if (strom) { halte(); zeichne(null); lage('Kamera pausiert.'); } }
      else if (!strom && !fragt && !d.getElementById('nochmal')) { lage('Kamera startet …'); starteKamera(); }
    });
    el('fertig').onclick = function() { ende(); w.close(); };
    el('ausloeser').onclick = function() { nimmAuf(null); };

    function scheitert(e) {
      var n = e && e.name, grund = e ? ' (' + n + ': ' + e.message + ')' : '';
      lage((n === 'NotAllowedError' && /system/i.test(e.message) ? 'Das Gerät erlaubt dem Browser die Kamera nicht. Am Handy: Einstellungen › Apps › dein Browser › Berechtigungen › Kamera. Am PC: Windows-Einstellungen › Datenschutz › Kamera.' :
        n === 'NotAllowedError' ? 'Die Kamera ist nicht erlaubt. Tippe links neben der Adresse auf das Symbol, erlaube dort die Kamera und tippe auf „Nochmal“.' :
        n === 'NotFoundError' ? 'An diesem Gerät ist keine Kamera.' : n === 'NotReadableError' ? 'Die Kamera lässt sich nicht starten, meist ist sie noch belegt. Schließe andere Kamera-Apps und alte Kamerafenster und tippe auf „Nochmal“. Hilft das nicht, beende den Browser ganz und öffne ihn neu.' : 'Die Kamera startet nicht. Bitte „Seite fotografieren“ nehmen.') + grund);
      el('fertig').textContent = 'Zurück';
      if (zuEnde) return;
      el('letzte').innerHTML = '<button id="nochmal">Nochmal</button>';
      el('nochmal').onclick = function() {
        zeigeLetzte();
        el('fertig').textContent = 'Fertig';
        lage('Kamera startet. Bitte den Zugriff erlauben.');
        starteKamera();
      };
    }
    if (!w.navigator.mediaDevices) { scheitert(); return; }
    starteKamera();
    /** Startet die Kamera. Ist sie noch belegt, folgen zwei weitere Versuche, zuletzt mit kleinerem Bild. */
    function starteKamera(versuch) {
      versuch = versuch || 0;
      fragt = true;
      halte();
      var kante = versuch < 2 ? 2560 : 1280;
      w.navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: kante }, height: { ideal: kante * 0.75 } } }).then(function(s) {
        fragt = false;
        strom = s;
        if (zuEnde || d.hidden) { halte(); if (!zuEnde) lage('Kamera pausiert.'); return; }
        s.getVideoTracks()[0].onended = function() { halte(); scheitert({ name: 'NotReadableError', message: 'Kamera wurde beendet' }); };
        video.srcObject = s;
        return video.play().then(function() { if (strom === s) { el('ausloeser').disabled = false; suche(s); } });
      }).catch(function(e) {
        fragt = false;
        if (zuEnde || (!strom && d.hidden)) return;
        halte();
        if (versuch < 2 && (e.name === 'NotReadableError' || e.name === 'AbortError')) {
          fragt = true;
          lage('Kamera ist noch belegt, neuer Versuch …');
          w.setTimeout(function() { fragt = false; if (!zuEnde && !d.hidden) starteKamera(versuch + 1); }, 1000 + versuch * 1000);
          return;
        }
        scheitert(e);
      });
    }

    function bild(kante) {
      var b = video.videoWidth, h = video.videoHeight, f = Math.min(1, kante / Math.max(b, h)), c = document.createElement('canvas');
      c.width = Math.round(b * f); c.height = Math.round(h * f);
      var g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(video, 0, 0, c.width, c.height);
      return c;
    }

    function zeichne(ecken, still) {
      var b = video.videoWidth, h = video.videoHeight, p = el('rahmen').firstChild;
      el('rahmen').setAttribute('viewBox', '0 0 ' + b + ' ' + h);
      p.setAttribute('points', (ecken || []).map(function(q) { return q[0] * b + ',' + q[1] * h; }).join(' '));
      p.setAttribute('class', still ? 'still' : '');
    }

    /** Läuft mehrmals pro Sekunde, bis das Fenster zugeht. */
    function suche(s) {
      if (zuEnde || strom !== s) return;
      if (!arbeitet && video.videoWidth) {
        try { pruefe(); } catch (e) { lage('Automatik gestört. Bitte selbst auslösen.'); }
      }
      w.setTimeout(function() { suche(s); }, 110);
    }

    function pruefe() {
      var c = bild(360), ecken = erkenneBlatt(c), jetzt = Date.now();
      var ganz = ecken && ecken.every(function(p) { return p[0] > 0.02 && p[1] > 0.02 && p[0] < 0.98 && p[1] < 0.98; });
      if (!ganz) {
        folge = null;
        zeichne(ecken, false);
        lage(ecken ? 'Etwas weiter weg: Alle vier Ecken müssen ins Bild.' : 'Suche das Blatt …');
        return;
      }
      var ruhig = folge && ecken.every(function(p, i) { return abstand(p, folge.ecken[i]) < 0.02; });
      if (ruhig) folge.zahl++; else folge = { ecken: ecken, seit: jetzt, zahl: 1 };
      if (zuletzt && aehnlich(zuletzt, abdruck(c, ecken)) > 0.88) {
        zeichne(ecken, false);
        lage(jetzt < ab ? 'Seite ' + seitenBilder.length + ' ist drin.' : 'Seite ' + seitenBilder.length + ' ist drin. Nächstes Blatt hinlegen oder „Fertig“.');
        folge.seit = jetzt;
        return;
      }
      zeichne(ecken, ruhig);
      lage(ruhig ? 'Blatt erkannt, kurz stillhalten …' : 'Blatt erkannt');
      if (ruhig && folge.zahl >= 4 && jetzt - folge.seit > 700 && jetzt > ab) nimmAuf(ecken);
    }

    /** Volles Foto, wenn das Gerät es kann, sonst das Bild aus dem Film. */
    function foto() {
      var film = bild(2200), spur = strom.getVideoTracks()[0];
      if (!w.ImageCapture || Math.max(film.width, film.height) >= 2200) return Promise.resolve([film]);
      var voll = Promise.resolve().then(function() { return new w.ImageCapture(spur).takePhoto(); }).then(verkleinere);
      return Promise.race([voll, warte(4000)]).then(function(c) { return c ? [c, film] : [film]; }, function() { return [film]; });
    }

    function nimmAuf(ecken) {
      if (arbeitet || zuEnde || !strom || !video.videoWidth) return;
      arbeitet = true;
      el('ausloeser').disabled = true;
      try { w.navigator.vibrate(60); } catch (e) {}
      el('blitz').style.opacity = 0.8;
      w.setTimeout(function() { el('blitz').style.opacity = 0; }, 90);
      lage('Foto wird zugeschnitten …');
      var klein = bild(360);
      foto().then(function(bilder) {
        return warte(30).then(function() {
          // Das volle Foto kann verwackelt oder anders beschnitten sein: dann zählt das Bild aus dem Film
          var s = neueSeite(bilder[0]);
          if (!s.erkannt && bilder[1]) { var t = neueSeite(bilder[1]); if (t.erkannt) s = t; }
          if (zuEnde) return;
          if (!s.erkannt && ecken) { lage('Verwackelt, ich versuche es noch einmal.'); return; }
          var e = ecken || erkenneBlatt(klein);
          zuletzt = e ? abdruck(klein, e) : null;
          seitenBilder.push(s);
          neue.push({ seite: s, vorher: zuletzt });
          zeigeLetzte();
          lage('Seite ' + seitenBilder.length + ' ist drin.' + (s.erkannt ? '' : ' Kein Blattrand erkannt, das ganze Foto wird verwendet.'));
        });
      }).catch(function() { lage('Das Foto hat nicht geklappt. Bitte noch einmal.'); }).then(function() {
        ab = Date.now() + 1500;
        folge = null;
        arbeitet = false;
        if (!zuEnde && strom) el('ausloeser').disabled = false;
      });
    }

    function zeigeLetzte() {
      var s = neue.length && neue[neue.length - 1].seite;
      el('letzte').innerHTML = s ? '<img alt="Seite ' + seitenBilder.length + '" src="' + s.url + '"><button id="weg">Löschen</button>' : '';
      if (s) el('weg').onclick = function() {
        if (arbeitet) return;
        var i = seitenBilder.indexOf(neue.pop().seite);
        if (i >= 0) seitenBilder.splice(i, 1);
        zuletzt = neue.length ? neue[neue.length - 1].vorher : null;
        ab = Date.now() + 1500;
        zeigeLetzte();
      };
    }
  }

  /** Kleines Graubild des Blattes, um dieselbe Seite nicht zweimal aufzunehmen. */
  function abdruck(c, ecken) {
    var gerade = entzerre(c, ecken), k = document.createElement('canvas'), b = 36, h = 50;
    k.width = b; k.height = h;
    var g = k.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(gerade, 0, 0, b, h);
    var d = pixel(k).data, a = new Float32Array(b * h), i, x, y;
    for (i = 0; i < a.length; i++) a[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2];
    // Rand weglassen und Schatten herausrechnen: jeder Punkt im Vergleich zu seiner Umgebung
    var o = [];
    for (y = 3; y < h - 3; y++) for (x = 3; x < b - 3; x++) {
      for (var s = 0, dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) s += a[(y + dy) * b + x + dx];
      for (var n = 0, ey = -1; ey <= 1; ey++) for (var ex = -1; ex <= 1; ex++) n += a[(y + ey) * b + x + ex];
      o.push(n / 9 - s / 49);
    }
    return o;
  }

  /** 1 = gleiche Seite, um 0 = andere Seite. Fast leere Seiten gelten als verschieden. */
  function aehnlich(a, b) {
    for (var ab = 0, aa = 0, bb = 0, i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
    return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
  }

  // Fenster zum Zuschneiden
  var zu = null; // { seite, bild (Canvas), ecken, filter, drehung }

  function oeffneZuschnitt(seite) {
    var img = new Image();
    img.onload = function() {
      var c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      zu = { seite: seite, bild: c, ecken: seite.ecken.map(function(p) { return p.slice(); }), filter: seite.filter, drehung: seite.drehung };
      $('zuschnitt').hidden = false;
      $('zuBild').innerHTML = '<img alt="Foto" src="' + seite.foto + '"><svg><polygon></polygon>' + '<circle r="16"></circle>'.repeat(4) + '</svg>';
      zeichneZuschnitt();
    };
    img.src = seite.foto;
  }

  function zeichneZuschnitt() {
    if (!zu) return;
    var f = $('zuFlaeche').getBoundingClientRect(), m = Math.min(f.width / zu.bild.width, f.height / zu.bild.height);
    var w = zu.bild.width * m, h = zu.bild.height * m, st = $('zuBild').style;
    st.width = w + 'px'; st.height = h + 'px'; st.left = (f.width - w) / 2 + 'px'; st.top = (f.height - h) / 2 + 'px';
    $('zuBild').querySelector('polygon').setAttribute('points', zu.ecken.map(function(p) { return p[0] * w + ',' + p[1] * h; }).join(' '));
    alle('#zuBild circle', function(c, i) { c.setAttribute('cx', zu.ecken[i][0] * w); c.setAttribute('cy', zu.ecken[i][1] * h); });
    alle('#zuFilter .chip', function(b) { b.classList.toggle('an', b.getAttribute('data-filter') === zu.filter); });
    $('zuDrehen').textContent = 'Drehen' + (zu.drehung ? ' (' + zu.drehung * 90 + '°)' : '');
  }
  window.addEventListener('resize', zeichneZuschnitt);

  $('zuBild').onpointerdown = function(ev) {
    var r = this.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height, nah = 0;
    var weg = function(p) { return Math.hypot((p[0] - x) * r.width, (p[1] - y) * r.height); };
    zu.ecken.forEach(function(p, i) { if (weg(p) < weg(zu.ecken[nah])) nah = i; });
    if (weg(zu.ecken[nah]) > 60) return;
    ev.preventDefault();
    var bild = this, ab = [zu.ecken[nah][0] - x, zu.ecken[nah][1] - y];
    bild.setPointerCapture(ev.pointerId);
    bild.onpointermove = function(e) {
      var g = function(v) { return Math.max(0, Math.min(1, v)); };
      zu.ecken[nah] = [g((e.clientX - r.left) / r.width + ab[0]), g((e.clientY - r.top) / r.height + ab[1])];
      zeichneZuschnitt();
    };
    bild.onpointerup = bild.onpointercancel = function() { bild.onpointermove = null; };
  };
  $('zuFilter').onclick = function(ev) { var b = ev.target.closest('.chip'); if (b) { zu.filter = b.getAttribute('data-filter'); zeichneZuschnitt(); } };
  $('zuDrehen').onclick = function() { zu.drehung = (zu.drehung + 1) % 4; zeichneZuschnitt(); };
  $('zuGanz').onclick = function() { zu.ecken = GANZ.map(function(p) { return p.slice(); }); zeichneZuschnitt(); };
  $('zuAuto').onclick = function() {
    var e = erkenneBlatt(zu.bild);
    if (e) { zu.ecken = e; zeichneZuschnitt(); }
    this.textContent = e ? 'Blatt erkennen' : 'Kein Blatt erkannt';
  };
  function schliesseZuschnitt() { zu = null; $('zuschnitt').hidden = true; $('zuBild').innerHTML = ''; $('zuAuto').textContent = 'Blatt erkennen'; }
  $('zuAbbrechen').onclick = schliesseZuschnitt;
  $('zuFertig').onclick = function() {
    var q = zu.ecken, vorzeichen = 0;
    for (var i = 0; i < 4; i++) { // Ecken dürfen sich nicht überkreuzen
      var a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
      vorzeichen += Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
    }
    if (vorzeichen !== 4 || flaeche(q) < 0.01) { this.textContent = 'Ecken bitte ordnen'; return; }
    this.textContent = 'Übernehmen';
    var ganz = q.every(function(p, i) { return p[0] === GANZ[i][0] && p[1] === GANZ[i][1]; });
    zu.seite.ecken = ganz ? GANZ : q;
    zu.seite.filter = zu.filter;
    zu.seite.drehung = zu.drehung;
    zu.seite.erkannt = true;
    rechne(zu.seite, zu.bild);
    schliesseZuschnitt();
    zeigeSeiten();
  };

  function zeigeSeiten() {
    $('seiten').innerHTML = seitenBilder.map(function(s, n) {
      return '<div><img alt="Seite ' + (n + 1) + '" src="' + s.url + '">Seite ' + (n + 1) + (s.erkannt ? '' : '<br><span class="fehler">Kein Blattrand erkannt</span>') +
        '<div class="knoepfe" style="justify-content:center;margin:6px 0"><button class="neben klein" data-schnitt="' + n + '">Zuschneiden</button><button class="neben klein" data-weg="' + n + '">Entfernen</button></div></div>';
    }).join('') + pdfs.map(function(f, n) {
      return '<div>' + esc(f.name) + '<br>eigenes Dokument<br><button class="neben klein" data-pdfweg="' + n + '">Entfernen</button></div>';
    }).join('');
    $('hochladen').disabled = laedtHoch || !(seitenBilder.length || pdfs.length);
    $('hochladen').textContent = anhangAn ? 'An ' + anhangAn.nummer + ' anhängen' : 'Ablegen';
    $('scanKnopf').textContent = seitenBilder.length ? 'Weitere Seiten scannen' : 'Automatisch scannen';
    $('fotoKnopf').textContent = seitenBilder.length ? 'Nächste Seite fotografieren' : 'Seite fotografieren';
  }
  $('seiten').onclick = function(ev) {
    var b = ev.target.closest('button');
    if (!b || laedtHoch) return;
    if (b.hasAttribute('data-schnitt')) { oeffneZuschnitt(seitenBilder[+b.getAttribute('data-schnitt')]); return; }
    if (b.hasAttribute('data-weg')) seitenBilder.splice(+b.getAttribute('data-weg'), 1);
    else pdfs.splice(+b.getAttribute('data-pdfweg'), 1);
    zeigeSeiten();
  };

  /** Baut aus JPEG-Bildern eine PDF, eine Seite je Bild, A4-breit. */
  function bauePdf(bilder) {
    var teile = [], laenge = 0, stellen = [];
    var dazu = function(x) {
      if (typeof x === 'string') { var b = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) b[i] = x.charCodeAt(i); x = b; }
      teile.push(x); laenge += x.length;
    };
    var objekt = function(n, inhalt) { stellen[n] = laenge; dazu(n + ' 0 obj\n' + inhalt + '\nendobj\n'); };
    dazu('%PDF-1.4\n');
    objekt(1, '<< /Type /Catalog /Pages 2 0 R >>');
    objekt(2, '<< /Type /Pages /Count ' + bilder.length + ' /Kids [' + bilder.map(function(_, n) { return (3 + n * 3) + ' 0 R'; }).join(' ') + '] >>');
    bilder.forEach(function(s, n) {
      var o = 3 + n * 3, quer = s.b > s.h, w = quer ? 842 : 595, h = Math.round(w * s.h / s.b);
      objekt(o, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /B ' + (o + 1) + ' 0 R >> >> /Contents ' + (o + 2) + ' 0 R >>');
      stellen[o + 1] = laenge;
      dazu((o + 1) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + s.b + ' /Height ' + s.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + s.bytes.length + ' >>\nstream\n');
      dazu(s.bytes);
      dazu('\nendstream\nendobj\n');
      var befehl = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /B Do Q';
      objekt(o + 2, '<< /Length ' + befehl.length + ' >>\nstream\n' + befehl + '\nendstream');
    });
    var start = laenge, anzahl = stellen.length;
    dazu('xref\n0 ' + anzahl + '\n0000000000 65535 f \n' + stellen.slice(1).map(function(p) { return ('0000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') +
      'trailer\n<< /Size ' + anzahl + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF');
    return new Blob(teile, { type: 'application/pdf' });
  }

  function alsBase64(blob) {
    return new Promise(function(ok, nein) {
      var r = new FileReader();
      r.onload = function() { ok(r.result.split(',')[1]); };
      r.onerror = function() { nein(new Error('Datei nicht lesbar')); };
      r.readAsDataURL(blob);
    });
  }

  $('hochladen').onclick = function() {
    var digital = $('nurDigital').checked, m = $('neuMeldung');
    var jetzt = new Date(), p2 = function(n) { return ('0' + n).slice(-2); };
    var name = 'Aufnahme ' + jetzt.getFullYear() + '-' + p2(jetzt.getMonth() + 1) + '-' + p2(jetzt.getDate()) + ' ' + p2(jetzt.getHours()) + '.' + p2(jetzt.getMinutes()) + '.' + p2(jetzt.getSeconds()) + '.pdf';
    var auftraege = pdfs.map(function(f) { return { name: f.name, blob: f, fertig: function() { pdfs.splice(pdfs.indexOf(f), 1); } }; });
    if (seitenBilder.length) auftraege.push({ name: name, blob: bauePdf(seitenBilder), fertig: function() { seitenBilder = []; } });
    var gesamt = auftraege.length, ziel = anhangAn, neu = [], stand = null;
    laedtHoch = true;
    ['hochladen', 'scanKnopf', 'fotoKnopf', 'dateiKnopf'].forEach(function(b) { $(b).disabled = true; });
    melde(m, 'Lade hoch …');
    auftraege.reduce(function(p, a, n) {
      return p.then(function() {
        if (gesamt > 1) zeigeLaden(m, 'Lade ' + (n + 1) + ' von ' + gesamt + ' hoch …', (n + 0.5) / gesamt);
        if (a.blob.size > 20 * 1024 * 1024) throw new Error(a.name + ' ist größer als 20 MB. Bitte aufteilen.');
        PROBE_APP.ausFotos(!(a.blob instanceof File));
        return alsBase64(a.blob);
      }).then(function(b64) {
        if (ziel) return new Promise(function(ok, nein) {
          ruf('apiNachtragen', [ziel.nummer, a.name, 'application/pdf', b64], function(r) { neu.push(r.n); stand = r.detail; ok(); }, nein);
        });
        return new Promise(function(ok, nein) { ruf('apiHochladen', [a.name, 'application/pdf', b64, digital], ok, nein); });
      }).then(a.fertig);
    }, Promise.resolve()).then(function() {
      melde(m, '');
      froh();
      if (ziel) { setzeAnhang(null); return; }
      m.innerHTML = ablegeBild() + (gesamt === 1 ? 'Dokument liegt' : gesamt + ' Dokumente liegen') + ' im Eingang. Die Nummer kommt automatisch, oder gleich jetzt:' +
        '<button class="neben" id="neuPruefen">Jetzt prüfen</button><div class="meldung" id="neuErgebnis" role="status"></div>';
      $('neuPruefen').onclick = function() { jetztPruefen(this, $('neuErgebnis')); };
    }, function(e) {
      melde(m, 'Fehler: ' + text(e) + ' Was noch angezeigt wird, ist nicht hochgeladen.', true);
    }).then(function() {
      laedtHoch = false;
      $('scanKnopf').disabled = $('fotoKnopf').disabled = $('dateiKnopf').disabled = false;
      zeigeSeiten();
      if (!neu.length) return;
      leseNachtraege(ziel.nummer, neu);
      nachtragNeu(ziel.nummer, stand);
      if (!anhangAn && offeneNr === null) oeffne(ziel.nummer); // bei einem Fehler bleibt die Seite mit dem Rest stehen
    });
  };

  // ---- Mehr: Export und Einstellungen ----
  function auswahl(id, titel, werte, aktuell) {
    return '<label for="' + id + '">' + titel + '</label><select id="' + id + '">' + werte.map(function(w) {
      return '<option value="' + esc(w[0]) + '"' + (String(w[0]) === String(aktuell) ? ' selected' : '') + '>' + esc(w[1]) + '</option>';
    }).join('') + '</select>';
  }
  function haken(id, t, an) { return '<label class="haken"><input type="checkbox" id="' + id + '"' + (an ? ' checked' : '') + '> ' + t + '</label>'; }
  function zahlfeld(id, titel, wert, min, max) {
    return '<div><label for="' + id + '">' + titel + '</label><input type="number" id="' + id + '" min="' + min + '" max="' + max + '" value="' + esc(wert) + '"></div>';
  }
  function katZeile(name, alt) {
    return '<div class="reihe" data-alt="' + esc(alt) + '"><input type="text" aria-label="Kategorie" maxlength="40" value="' + esc(name) + '"><button class="neben klein" data-katweg="1">Entfernen</button></div>';
  }

  function komma(n, stellen) { return n.toFixed(stellen).replace('.', ','); }
  function dollar(n) { return n > 0 && n < 0.01 ? 'unter 0,01 $' : komma(n, 2) + ' $'; }
  function balken(titel, wert, anteil) {
    return '<div class="reihe" style="border:0;padding-bottom:0"><span class="text">' + titel + '</span><span class="rechts">' + wert + '</span></div>' +
      '<div class="fuell"><i style="width:' + Math.max(0, Math.min(100, anteil * 100)).toFixed(1) + '%"></i></div>';
  }
  function ladeVerbrauch() {
    var ziel = $('verbrauch');
    ruf('apiVerbrauch', [], function(v) {
      var l = v.laufzeit, m = v.mails, d = v.dokumente, echt = v.konto && !v.konto.fehler, k = echt ? v.konto : v.kosten;
      klappInfo('Verbrauch', dollar(k.monat) + ' im Monat');
      ziel.innerHTML =
        balken('Laufzeit heute', komma(l.auto, 1) + ' von ' + l.limit + ' Min.', l.auto / l.limit) +
        '<p class="meta">Noch etwa ' + Math.max(0, Math.floor(l.limit - l.auto)) + ' Minuten frei für das automatische Prüfen.' +
          (l.hand ? ' Dazu ' + komma(l.hand, 1) + ' Min. durch „Jetzt prüfen“.' : '') + '</p>' +
        (m.uebrig === null ? '' : balken('E-Mails heute', 'noch ' + m.uebrig + ' von ' + m.limit, (m.limit - m.uebrig) / m.limit)) +
        '<div class="reihe"><span class="text">Dokumente</span><span class="rechts">' + d.heute + ' heute<br>' + d.monat + ' im Monat<br>' + d.alle + ' gesamt</span></div>' +
        '<div class="reihe"><span class="text">Claude-Kosten' + (echt ? '' : ', geschätzt') + '</span><span class="rechts">' + dollar(k.heute) + ' heute<br>' + dollar(k.monat) + ' im Monat</span></div>' +
        '<p class="meta">' + (echt
          ? 'Die Kosten kommen aus deinem Claude-Konto, alle Schlüssel zusammen. Die letzte Stunde fehlt meist noch.' + (k.lueckenhaft ? ' Ein Teil der heutigen Nutzung hat keinen hinterlegten Preis und fehlt.' : '')
          : (v.konto ? esc(v.konto.fehler) + ' ' : '') + 'Die Kosten sind aus den gelesenen Dokumenten geschätzt.') +
          ' Dein Guthaben steht auf <a href="https://platform.claude.com/settings/billing" target="_blank" rel="noopener">platform.claude.com</a>.</p>' +
        '<p class="meta">Die Laufzeit misst PaperDarko selbst. Google zählt etwas anders: Das Limit wird 24 Stunden nach der ersten Nutzung frei, nicht um Mitternacht.</p>';
    }, function(err) { ziel.innerHTML = '<p class="meta" style="margin:0">Verbrauch nicht verfügbar: ' + esc(text(err)) + '</p>'; });
  }

  // ---- Mehr: Sicherung ----
  var sicherungOffen = 0; // zählt mit, damit eine alte Antwort keine neue Auswahl überschreibt
  function zeitDe(s) { return s ? datumDe(s.slice(0, 10)) + ', ' + s.slice(11, 16) + ' Uhr' : ''; }
  function ladeSicherung(name, args, danach) {
    var ziel = $('sicherung');
    ruf(name || 'apiSicherung', args || [], function(s) { zeigeSicherung(s); if (danach) danach(); }, function(err) {
      if (name) { sperreSicherung(false); melde($('sMeldung'), 'Fehler: ' + text(err), true); return; }
      ziel.innerHTML = '<p class="fehler" style="margin:0">Laden nicht möglich: ' + esc(text(err)) + '</p>';
    });
  }
  function sperreSicherung(an) { alle('#sicherung button, #sicherung select', function(b) { b.disabled = an; }); }

  function zeigeSicherung(s) {
    sicherungOffen++;
    klappInfo('Sicherung', s.fehler || s.hinweis ? 'Bitte prüfen' : s.zeit ? datumDe(s.zeit.slice(0, 10)) : 'noch nie', !!(s.fehler || s.hinweis));
    $('sicherung').innerHTML =
      '<div class="reihe"><span class="text">Register und Einstellungen</span><span class="rechts">' + (s.zeit ? esc(zeitDe(s.zeit)) + '<br>' + s.n + (s.n === 1 ? ' Dokument' : ' Dokumente') : 'noch nie') + '</span></div>' +
      '<div class="reihe"><span class="text">Kopie auf dem PC</span><span class="rechts">' + (s.pc ? esc(zeitDe(s.pc)) : 'noch nicht eingerichtet') + '</span></div>' +
      (s.fehler ? '<p class="fehler">Letzter Versuch: ' + esc(s.fehler) + '</p>' : '') + (s.hinweis ? '<p class="fehler">' + esc(s.hinweis) + '</p>' : '') +
      '<p class="meta">PaperDarko sichert jeden Tag von allein' + (s.naechste ? ', das nächste Mal ab ' + esc(datumDe(s.naechste)) : '') +
        '. Die Stände liegen im <a href="' + esc(s.ordner) + '" target="_blank" rel="noopener">Ordner Sicherung</a>.</p>' +
      '<div class="knoepfe"><button class="neben" id="sJetzt">Jetzt sichern</button></div>' +
      (s.staende.length ? '<details style="margin-top:8px"><summary>Etwas zurückholen</summary>' +
        auswahl('sStand', 'Stand', s.staende.map(function(x) { return [x.id, datumDe(x.am) + (x.zeit ? ', ' + x.zeit + ' Uhr' : '') + (x.vorher ? ', Zwischenstand' : '')]; }), s.staende[0].id) +
        '<div class="knoepfe"><button class="neben" id="sVergleich">Vergleichen</button><button class="neben" id="sDateien">Fehlende Dateien suchen</button></div>' +
        '<p class="meta">Vergleichen ändert nichts. Du siehst erst die Unterschiede und entscheidest dann.</p><div id="sErgebnis"></div></details>' : '') +
      (s.geloescht.length ? '<details style="margin-top:8px" id="sPapierkorb"><summary>Gelöschte Dokumente (' + s.geloescht.length + ')</summary><p class="meta">Nach 30 Tagen leert Google Drive den Papierkorb, dann sind sie weg.</p>' +
        s.geloescht.map(function(g) {
          return '<div class="reihe"><span class="text"><span class="nr">' + esc(g.nummer) + '</span> ' + esc(g.titel) + '<div class="meta">gelöscht am ' + esc(datumDe(g.am)) + '</div></span>' +
            '<button class="neben klein" data-doch="' + esc(g.nummer) + '">Zurückholen</button></div>';
        }).join('') + '</details>' : '') +
      '<div class="meldung" id="sMeldung" role="status"></div>';
    alle('#sicherung [data-doch]', function(b) {
      var nr = b.getAttribute('data-doch');
      b.onclick = function() {
        holeZurueck(nr, b, $('sMeldung'), function() {
          aktualisiere();
          ladeSicherung('', [], function() { melde($('sMeldung'), nr + ' ist wieder da.'); });
        });
      };
    });
    $('sJetzt').onclick = function() {
      sperreSicherung(true);
      melde($('sMeldung'), 'Sichere …');
      ladeSicherung('apiSichern', [], function() { melde($('sMeldung'), 'Gesichert.'); });
    };
    if (!s.staende.length) return;
    $('sStand').onchange = function() { sicherungOffen++; $('sErgebnis').innerHTML = ''; };
    $('sDateien').onclick = function() {
      sperreSicherung(true);
      melde($('sMeldung'), 'Prüfe alle Dateien …');
      ruf('apiDateienPruefen', [], function(d) { sperreSicherung(false); melde($('sMeldung'), dateienText(d)); },
        function(err) { sperreSicherung(false); melde($('sMeldung'), 'Fehler: ' + text(err), true); });
    };
    $('sVergleich').onclick = function() {
      var id = $('sStand').value, nr = ++sicherungOffen;
      sperreSicherung(true);
      melde($('sMeldung'), 'Vergleiche …');
      ruf('apiSicherungVergleich', [id], function(v) {
        sperreSicherung(false);
        melde($('sMeldung'), '');
        if (nr === sicherungOffen) zeigeVergleich(id, v);
      }, function(err) { sperreSicherung(false); melde($('sMeldung'), 'Fehler: ' + text(err), true); });
    };
  }

  function dateienText(d) {
    return (d.verknuepft ? d.verknuepft + (d.verknuepft === 1 ? ' Datei' : ' Dateien') + ' wieder verknüpft. ' : '') +
      (d.anzahlFehlt ? 'Keine Datei gefunden zu: ' + d.fehlen.join(', ') + (d.anzahlFehlt > d.fehlen.length ? ' und ' + (d.anzahlFehlt - d.fehlen.length) + ' weiteren' : '') + '.' : 'Zu jedem Dokument gibt es die Datei.');
  }

  function zeigeVergleich(id, v) {
    var liste = function(titel, anzahl, eintraege, zeile) {
      if (!anzahl) return '';
      return '<details><summary>' + titel + ' (' + anzahl + ')</summary>' + eintraege.map(function(k) {
        return '<div class="reihe"><span class="text"><span class="nr">' + esc(k.nummer) + '</span> ' + esc(k.titel) + '<div class="meta">' + esc(zeile(k)) + '</div></span></div>';
      }).join('') + (anzahl > eintraege.length ? '<p class="meta">und ' + (anzahl - eintraege.length) + ' weitere</p>' : '') + '</details>';
    };
    var etwas = v.anzahlFehlend || v.anzahlGeaendert || v.einstellungen;
    $('sErgebnis').innerHTML = '<div class="info">Stand vom ' + esc(zeitDe(v.am)) + '</div>' +
      liste('Fehlen heute im Register', v.anzahlFehlend, v.fehlend, function(k) { return k.absender; }) +
      liste('Seitdem geändert', v.anzahlGeaendert, v.geaendert, function(k) { return k.felder; }) +
      (v.spaeter ? '<p class="meta">' + v.spaeter + (v.spaeter === 1 ? ' Dokument kam' : ' Dokumente kamen') + ' später dazu und ' + (v.spaeter === 1 ? 'bleibt' : 'bleiben') + ' in jedem Fall.</p>' : '') +
      (v.geloescht ? '<p class="meta">' + v.geloescht + (v.geloescht === 1 ? ' Dokument hast' : ' Dokumente hast') + ' du seitdem gelöscht. Das bleibt so.</p>' : '') +
      (v.nachtraege ? '<p class="meta">Bei ' + v.nachtraege + (v.nachtraege === 1 ? ' Dokument' : ' Dokumenten') + ' haben sich Nachträge geändert. Sie bleiben, wie sie heute sind.</p>' : '') +
      (etwas
        ? (v.anzahlFehlend ? haken('sFehlend', 'Fehlende Dokumente wieder eintragen', true) : '') +
          (v.anzahlGeaendert ? haken('sGeaendert', 'Geänderte Dokumente auf diesen Stand zurücksetzen', false) : '') +
          (v.einstellungen ? haken('sEinst', 'Einstellungen, gemerkte Suchen und bekannte Absender zurücksetzen', false) : '') +
          '<button class="haupt" id="sHolen">Zurückholen</button><p class="meta">Dein jetziger Stand wird vorher gesichert.</p>'
        : '<p class="meta">' + (v.geloescht || v.nachtraege ? 'Sonst keine' : 'Keine') + ' Unterschiede. Register und Einstellungen sind wie damals.</p>');
    if (!etwas) return;
    alle('#sErgebnis input', function(c) { c.onchange = function() { var b = $('sHolen'); b.removeAttribute('data-sicher'); b.textContent = 'Zurückholen'; }; });
    $('sHolen').onclick = function() {
      var an = function(x) { return !!$(x) && $(x).checked; };
      var was = { fehlend: an('sFehlend'), geaendert: an('sGeaendert'), einstellungen: an('sEinst') };
      if (!was.fehlend && !was.geaendert && !was.einstellungen) { melde($('sMeldung'), 'Bitte erst etwas ankreuzen.', true); return; }
      // Zweiter Tipp nötig, damit es nicht aus Versehen passiert
      if (!this.getAttribute('data-sicher')) { this.setAttribute('data-sicher', '1'); this.textContent = 'Wirklich zurückholen? Nochmal tippen'; return; }
      sperreSicherung(true);
      melde($('sMeldung'), 'Hole zurück …');
      ruf('apiSicherungZurueckholen', [id, was], function(r) {
        var t = [];
        if (was.fehlend) t.push(r.fehlend + (r.fehlend === 1 ? ' Dokument' : ' Dokumente') + ' wieder eingetragen.');
        if (was.geaendert) t.push(r.geaendert + (r.geaendert === 1 ? ' Dokument' : ' Dokumente') + ' zurückgesetzt.');
        if (was.einstellungen) t.push('Einstellungen zurückgesetzt.');
        if (r.dateien) t.push(dateienText(r.dateien));
        ruf('apiStart', [], function(m) { uebernehmeMeta(m); zuTunDaten = m.zuTun; zeigeZuTun(); zeigeMehr(function() { melde($('sMeldung'), t.join(' ')); }); },
          function(err) { sperreSicherung(false); melde($('sMeldung'), t.join(' ') + ' Bitte die Seite neu laden: ' + text(err), true); });
      }, function(err) { sperreSicherung(false); melde($('sMeldung'), 'Fehler: ' + text(err), true); });
    };
  }

  function zeigeMehr(danach) {
    var e = meta.einstellungen, stunden = [];
    for (var h = 0; h < 24; h++) stunden.push([h, h + ' Uhr']);
    $('s-mehr').innerHTML = ALLE_KLAPP +
      '<h2>Verbrauch</h2><div class="box" id="verbrauch"><p class="meta" style="margin:0">Lade …' + LADEBALKEN + '</p></div>' +
      '<h2>Sicherung</h2><div class="box" id="sicherung"><p class="meta" style="margin:0">Lade …' + LADEBALKEN + '</p></div>' +
      '<h2>Dokumente speichern</h2><div class="box"><p class="meta" style="margin-top:0">Lädt deine Dokumente als ZIP-Datei auf dieses Gerät, mit einer Liste für Excel. Einzelne Dokumente speicherst du in ihrer Ansicht, eine genauere Auswahl unter „Suchen“.</p>' +
        auswahl('zJahr', 'Jahr der Nummer', [['', 'Alle Jahre']].concat(meta.jahre.map(function(j) { return [j, j]; })), '') +
        auswahl('zKat', 'Kategorie', [['', 'Alle Kategorien']].concat(meta.alleKategorien.map(function(k) { return [k, k]; })), '') +
        haken('zAlte', 'Auch ersetzte und ungültige', true) + '<button class="haupt" id="zipAlle">Als ZIP speichern</button></div>' +
      '<h2>Steuer-Export</h2><div class="box"><p class="meta" style="margin-top:0">Alle Dokumente eines Jahres als neue Google-Tabelle mit Beträgen und Links, im Ordner Papierkram.</p>' +
        (meta.dokumentjahre.length
          ? auswahl('xJahr', 'Jahr auf dem Dokument', meta.dokumentjahre.map(function(j) { return [j, j]; }), meta.dokumentjahre[0]) +
            '<details style="margin-top:8px"><summary>Nur bestimmte Kategorien</summary><div id="xKat">' + meta.alleKategorien.map(function(k) {
              return '<label class="haken"><input type="checkbox" value="' + esc(k) + '"> ' + esc(k) + '</label>'; }).join('') + '</div></details>' +
            '<button class="haupt" id="export">Tabelle erstellen</button><div class="meldung" id="xMeldung" role="status"></div>'
          : '<p class="meta">Noch keine Dokumente mit Datum.</p>') + '</div>' +
      '<h2>Einstellungen</h2>' + stilAuswahl() +
      '<div class="box"><strong>Anzeige</strong><div class="zwei"><div>' + auswahl('design', 'Design', [['sonne', 'Nach Sonnenauf- und -untergang'], ['auto', 'Wie das Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']], e.design) +
        '</div><div>' + auswahl('schrift', 'Schrift', [[16, 'Normal'], [18, 'Größer'], [20, 'Sehr groß']], e.schrift) + '</div></div></div>' +
      '<div class="box"><strong>Eingang prüfen</strong>' + auswahl('intervall', 'Wie oft', [[5, 'Alle 5 Minuten'], [10, 'Alle 10 Minuten'], [15, 'Alle 15 Minuten'], [30, 'Alle 30 Minuten']], e.intervall) +
        haken('nachtpause', 'Nachts pausieren', e.nachtpause) + '<div class="zwei"><div>' + auswahl('nachtVon', 'Pause von', stunden, e.nachtVon) + '</div><div>' + auswahl('nachtBis', 'bis', stunden, e.nachtBis) + '</div></div></div>' +
      '<div class="box"><strong>E-Mails an dich</strong>' + auswahl('mail', 'Neue Dokumente melden', [['sofort', 'Sofort'], ['taeglich', 'Einmal am Tag gesammelt'], ['probleme', 'Nur bei Problemen']], e.mail) +
        auswahl('mailStunde', 'Uhrzeit für die gesammelte Mail', stunden, e.mailStunde) +
        zahlfeld('erinnerungTage', 'An Fristen erinnern: Tage vorher und am Tag selbst (0 = aus)', e.erinnerungTage, 0, 60) +
        zahlfeld('kuendigungTage', 'An Kündigungsfristen erinnern: Tage vorher, dann 7 Tage und 1 Tag vorher (0 = aus)', e.kuendigungTage, 0, 180) +
        '<p class="meta">Diese Erinnerungen kommen per Mail. In den Kalender kommt eine Frist nur, wenn du sie unter „To-Do“ oder im Dokument selbst einträgst.</p></div>' +
      '<div class="box"><strong>Kiste</strong><div class="zwei"><div><label for="kiste">Name</label><input type="text" id="kiste" maxlength="30" value="' + esc(e.kiste) + '"></div>' +
        zahlfeld('fachGroesse', 'Blätter pro Fach', e.fachGroesse, 5, 1000) + '</div><p class="meta">Gilt nur für neue Dokumente.</p>' +
        '<label for="orte">Eigene Ablageorte, einer pro Zeile</label><textarea id="orte" rows="3" placeholder="z. B. Tresor">' + esc(e.orte.join('\n')) + '</textarea></div>' +
      '<div class="box"><strong>Lesen und Ablegen</strong>' + haken('mailAlsPdf', 'Bei E-Mails mit Anhang auch die Mail selbst als PDF ablegen', e.mailAlsPdf) +
        haken('gruendlich', 'Gründlicher lesen (teurer, für schwierige Scans)', e.gruendlich) +
        '<label for="mailAbsender">Bekannte Absender, eine Adresse pro Zeile</label><textarea id="mailAbsender" rows="3">' + esc((e.mailAbsender || []).join('\n')) + '</textarea>' +
        '<p class="meta">Mails von ihnen an deine +papierkram-Adresse werden direkt abgelegt. Bei allen anderen fragt dich „To-Do“ vorher.</p></div>' +
      '<div class="box"><strong>Kategorien</strong><p class="meta">Umbenennen ändert auch vorhandene Dokumente. Entfernte Kategorien bleiben bei alten Dokumenten stehen.</p><div id="katListe">' +
        meta.kategorien.map(function(k) { return katZeile(k, k); }).join('') + '</div><button class="neben" id="katNeu">Kategorie hinzufügen</button></div>' +
      '<button class="haupt" id="einstSpeichern">Einstellungen speichern</button><div class="meldung" id="einstMeldung" role="status"></div>';

    klappbar();
    stilAuswahlBereit();
    ladeVerbrauch();
    ladeSicherung(null, null, typeof danach === 'function' ? danach : null);
    $('zipAlle').onclick = function() { speichereDateien('Dokumente speichern', { jahr: $('zJahr').value, kategorie: $('zKat').value, alle: $('zAlte').checked, richtung: 'auf' }); };
    if ($('export')) $('export').onclick = function() {
      var b = this, kats = [];
      alle('#xKat input:checked', function(c) { kats.push(c.value); });
      b.disabled = true;
      melde($('xMeldung'), 'Erstelle Tabelle …');
      ruf('apiExport', [$('xJahr').value, kats], function(r) {
        b.disabled = false;
        $('xMeldung').className = 'meldung';
        $('xMeldung').innerHTML = r.anzahl + (r.anzahl === 1 ? ' Dokument: ' : ' Dokumente: ') + '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.name) + ' öffnen</a>';
      }, function(err) { b.disabled = false; melde($('xMeldung'), 'Fehler: ' + text(err), true); });
    };
    $('katNeu').onclick = function() {
      $('katListe').insertAdjacentHTML('beforeend', katZeile('', ''));
      $('katListe').lastElementChild.querySelector('input').focus();
    };
    $('katListe').onclick = function(ev) { if (ev.target.closest('[data-katweg]')) ev.target.closest('.reihe').remove(); klappInfos(); };
    $('einstSpeichern').onclick = function() {
      var b = this, neu = { kategorien: [] }, umbenannt = {};
      ['design', 'schrift', 'intervall', 'nachtVon', 'nachtBis', 'mail', 'mailStunde', 'erinnerungTage', 'kuendigungTage', 'kiste', 'fachGroesse'].forEach(function(f) { neu[f] = $(f).value; });
      neu.orte = $('orte').value.split('\n');
      neu.mailAbsender = $('mailAbsender').value.split('\n');
      ['nachtpause', 'mailAlsPdf', 'gruendlich'].forEach(function(f) { neu[f] = $(f).checked; });
      alle('#katListe .reihe', function(r) {
        var name = r.querySelector('input').value.trim(), alt = r.getAttribute('data-alt');
        if (!name) return;
        neu.kategorien.push(name);
        if (alt && alt !== name) umbenannt[alt] = name;
      });
      b.disabled = true;
      melde($('einstMeldung'), 'Speichere …');
      ruf('apiEinstellungen', [neu, umbenannt], function(m) {
        if (m.einstellungen.design !== meta.einstellungen.design) merkeAnsicht(null);
        uebernehmeMeta(m);
        zeigeMehr();
        melde($('einstMeldung'), 'Gespeichert.');
        froh();
      }, function(err) { b.disabled = false; melde($('einstMeldung'), 'Fehler: ' + text(err), true); });
    };
  }

  design();
  start();
