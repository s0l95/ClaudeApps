// Trainingslogik ohne Oberflaeche. Bewusst ES5, damit auch aeltere Kindle-Browser sie verstehen.
var Logik = (function () {
  // Plan und ids wie in der Handy-App (../homegym). Startgewichte sind geschaetzt und gelten nur beim ersten Mal.
  // Die id verbindet eine Uebung mit ihrem Verlauf: Namen darf man aendern, ids nicht.
  var PAUSE = 90; // Sekunden
  var GERAETE = {
    lh: { gewicht: 'Gewicht gesamt', schritt: 2.5 },
    kh: { gewicht: 'Gewicht je Hantel', schritt: 1 },
    kb: { gewicht: 'Kettlebell', stufen: [8, 10, 12, 24] },
    bw: { gewicht: 'Zusatzgewicht', schritt: 2.5 }
  };
  var TAGE = [
    { id: 'oka', name: 'Oberkörper A' }, { id: 'uka', name: 'Unterkörper A' },
    { id: 'okb', name: 'Oberkörper B' }, { id: 'ukb', name: 'Unterkörper B' }
  ];
  function ue(id, name, geraet, saetze, wdh, kg) {
    return { id: id, name: name, geraet: geraet, saetze: saetze, wdh: wdh, kg: kg, pause: PAUSE };
  }
  var PLAN = {
    oka: [
      ue('bank', 'Bankdrücken', 'lh', 3, 8, 40),
      ue('klimm', 'Klimmzüge', 'bw', 3, 6, 0),
      ue('schulter-kh', 'Schulterdrücken Kurzhantel', 'kh', 3, 10, 10),
      ue('rudern-kh', 'Rudern einarmig', 'kh', 3, 10, 14),
      ue('curls', 'Bizepscurls', 'kh', 2, 12, 8)
    ],
    uka: [
      ue('kniebeuge', 'Kniebeuge', 'lh', 3, 8, 40),
      ue('rdl', 'Rumänisches Kreuzheben', 'lh', 3, 8, 40),
      ue('split', 'Bulgarische Kniebeuge', 'kh', 3, 10, 8),
      ue('waden', 'Wadenheben', 'kh', 3, 15, 12),
      ue('beinheben', 'Beinheben hängend', 'bw', 2, 10, 0)
    ],
    okb: [
      ue('ohp', 'Schulterdrücken Langhantel', 'lh', 3, 8, 25),
      ue('rudern-lh', 'Langhantelrudern', 'lh', 3, 8, 30),
      ue('schraeg', 'Schrägbankdrücken Kurzhantel', 'kh', 3, 10, 12),
      ue('chin', 'Klimmzüge Untergriff', 'bw', 3, 6, 0),
      ue('seit', 'Seitheben', 'kh', 2, 15, 5)
    ],
    ukb: [
      ue('kreuz', 'Kreuzheben', 'lh', 3, 5, 50),
      ue('goblet', 'Goblet Squat', 'kb', 3, 12, 12),
      ue('swing', 'Kettlebell Swing', 'kb', 3, 15, 12),
      ue('ausfall', 'Ausfallschritte', 'kh', 3, 10, 8)
    ]
  };
  var DOPPELTIPP = 1500; // E-Ink reagiert traege, da tippt man schnell zweimal

  function leer() { return { v: 1, aktiv: null, verlauf: [] }; }
  function istObjekt(o) { return !!o && typeof o === 'object' && !(o instanceof Array); }

  // null = Daten vorhanden, aber unlesbar
  function laden(text) {
    var s;
    if (!text) return leer();
    try { s = JSON.parse(text); } catch (e) { return null; }
    if (!istObjekt(s) || !(s.verlauf instanceof Array)) return null;
    if (s.aktiv) {
      if (!istObjekt(s.aktiv.werte) || !istObjekt(s.aktiv.entwurf)) return null;
      // Training aus einem frueheren Plan: abschliessen statt verwerfen
      if (!PLAN[s.aktiv.tag]) { beenden(s); return s; }
      s.aktiv.index = Math.min(PLAN[s.aktiv.tag].length - 1, Math.max(0, s.aktiv.index || 0));
    }
    return s;
  }

  function tagName(id) {
    for (var i = 0; i < TAGE.length; i++) if (TAGE[i].id === id) return TAGE[i].name;
    return 'Tag ' + id;
  }
  function naechsterTag(s) {
    var letzter = s.verlauf.length ? s.verlauf[s.verlauf.length - 1].tag : null;
    for (var i = 0; i < TAGE.length; i++) if (TAGE[i].id === letzter) return TAGE[(i + 1) % TAGE.length].id;
    return TAGE[0].id;
  }

  function starten(s, tag, jetzt) {
    s.aktiv = { tag: tag, datum: jetzt, index: 0, werte: {}, entwurf: {}, pauseBis: 0, letzterTipp: 0 };
  }
  function saetze(s, id) { return (s.aktiv && s.aktiv.werte[id]) || []; }

  function letztesMal(s, id) {
    for (var i = s.verlauf.length - 1; i >= 0; i--) {
      var w = s.verlauf[i].werte[id];
      if (w && w.length) return w;
    }
    return null;
  }

  function vorgabe(s, u) {
    var e = s.aktiv.entwurf[u.id];
    if (e) return { kg: e.kg, wdh: e.wdh };
    var heute = saetze(s, u.id), alt = letztesMal(s, u.id), n = heute.length;
    var vorher = n ? heute[n - 1] : null;
    var damals = alt ? alt[Math.min(n, alt.length - 1)] : null;
    return {
      kg: vorher ? vorher.kg : damals ? damals.kg : u.kg,
      wdh: damals ? damals.wdh : vorher ? vorher.wdh : u.wdh
    };
  }

  function aendern(s, u, feld, richtung) {
    var w = vorgabe(s, u);
    var g = GERAETE[u.geraet], kg = w.kg, passend;
    if (feld === 'kg' && g.stufen) {
      passend = g.stufen.filter(function (x) { return richtung > 0 ? x > kg : x < kg; });
      if (passend.length) w.kg = richtung > 0 ? passend[0] : passend[passend.length - 1];
    } else if (feld === 'kg') w.kg = Math.min(500, Math.max(0, Math.round((kg + richtung * g.schritt) * 100) / 100));
    else w.wdh = Math.min(100, Math.max(1, w.wdh + richtung));
    s.aktiv.entwurf[u.id] = w;
  }

  function satzFertig(s, u, jetzt) {
    var a = s.aktiv, liste = saetze(s, u.id), abstand = jetzt - a.letzterTipp;
    if (liste.length >= u.saetze || (abstand >= 0 && abstand < DOPPELTIPP)) return false;
    a.werte[u.id] = liste.concat([vorgabe(s, u)]);
    delete a.entwurf[u.id];
    a.letzterTipp = jetzt;
    a.pauseBis = jetzt + u.pause * 1000;
    return true;
  }

  function satzLoeschen(s, u) {
    var liste = saetze(s, u.id);
    if (!liste.length) return;
    s.aktiv.entwurf[u.id] = liste[liste.length - 1];
    s.aktiv.werte[u.id] = liste.slice(0, -1);
    s.aktiv.pauseBis = 0;
    s.aktiv.letzterTipp = 0;
  }

  function beenden(s) {
    var a = s.aktiv, werte = {}, anzahl = 0, id;
    for (id in a.werte) if (a.werte[id].length) { werte[id] = a.werte[id]; anzahl++; }
    if (anzahl) s.verlauf.push({ tag: a.tag, datum: a.datum, werte: werte });
    s.aktiv = null;
  }

  function einheiten(s, id, max) {
    var r = [];
    for (var i = s.verlauf.length - 1; i >= 0 && r.length < max; i--) {
      var w = s.verlauf[i].werte[id];
      if (w && w.length) r.push({ datum: s.verlauf[i].datum, saetze: w });
    }
    return r;
  }

  function bestleistung(s, id) {
    var b = null;
    s.verlauf.forEach(function (e) {
      (e.werte[id] || []).forEach(function (x) {
        if (!b || x.kg > b.kg || (x.kg === b.kg && x.wdh > b.wdh)) b = { kg: x.kg, wdh: x.wdh };
      });
    });
    return b;
  }

  function kgText(kg) { return kg ? String(kg).replace('.', ',') + ' kg' : 'Körpergewicht'; }

  // "60 kg × 8, 8, 7", bei wechselndem Gewicht "60 kg × 8 / 62,5 kg × 6"
  function saetzeText(liste) {
    var teile = [], kg = null;
    liste.forEach(function (x) {
      if (x.kg === kg) teile[teile.length - 1] += ', ' + x.wdh;
      else { teile.push(kgText(x.kg) + ' × ' + x.wdh); kg = x.kg; }
    });
    return teile.join(' / ');
  }

  return {
    PLAN: PLAN, TAGE: TAGE, GERAETE: GERAETE, tagName: tagName, naechsterTag: naechsterTag, leer: leer, laden: laden, starten: starten, saetze: saetze, letztesMal: letztesMal,
    vorgabe: vorgabe, aendern: aendern, satzFertig: satzFertig, satzLoeschen: satzLoeschen, beenden: beenden,
    einheiten: einheiten, bestleistung: bestleistung, kgText: kgText, saetzeText: saetzeText
  };
})();
if (typeof module !== 'undefined') module.exports = Logik;
