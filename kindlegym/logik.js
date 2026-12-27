// Trainingslogik ohne Oberflaeche. Bewusst ES5, damit auch aeltere Kindle-Browser sie verstehen.
var Logik = (function () {
  // kg = Startgewicht (0 = Koerpergewicht), schritt = Aenderung pro Tipp, pause in Sekunden.
  // Die id verbindet eine Uebung mit ihrem Verlauf: Namen darf man aendern, ids nicht.
  var PLAN = {
    A: [
      { id: 'kniebeuge', name: 'Kniebeuge', kg: 40, schritt: 2.5, wdh: 8, saetze: 3, pause: 120 },
      { id: 'bankdruecken', name: 'Bankdrücken', kg: 40, schritt: 2.5, wdh: 8, saetze: 3, pause: 120 },
      { id: 'rudern', name: 'Rudern', kg: 30, schritt: 2.5, wdh: 10, saetze: 3, pause: 90 },
      { id: 'seitheben', name: 'Seitheben', kg: 6, schritt: 1, wdh: 12, saetze: 3, pause: 60 },
      { id: 'crunches', name: 'Crunches', kg: 0, schritt: 2.5, wdh: 15, saetze: 3, pause: 60 }
    ],
    B: [
      { id: 'kreuzheben', name: 'Kreuzheben', kg: 50, schritt: 2.5, wdh: 6, saetze: 3, pause: 150 },
      { id: 'schulterdruecken', name: 'Schulterdrücken', kg: 25, schritt: 2.5, wdh: 8, saetze: 3, pause: 120 },
      { id: 'klimmzuege', name: 'Klimmzüge', kg: 0, schritt: 2.5, wdh: 6, saetze: 3, pause: 120 },
      { id: 'ausfallschritte', name: 'Ausfallschritte', kg: 10, schritt: 2, wdh: 10, saetze: 3, pause: 90 },
      { id: 'bizepscurls', name: 'Bizepscurls', kg: 10, schritt: 1, wdh: 12, saetze: 3, pause: 60 }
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
      if (!PLAN[s.aktiv.tag] || !istObjekt(s.aktiv.werte) || !istObjekt(s.aktiv.entwurf)) return null;
      s.aktiv.index = Math.min(PLAN[s.aktiv.tag].length - 1, Math.max(0, s.aktiv.index || 0));
    }
    return s;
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
    if (feld === 'kg') w.kg = Math.min(500, Math.max(0, Math.round((w.kg + richtung * u.schritt) * 100) / 100));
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
    PLAN: PLAN, leer: leer, laden: laden, starten: starten, saetze: saetze, letztesMal: letztesMal,
    vorgabe: vorgabe, aendern: aendern, satzFertig: satzFertig, satzLoeschen: satzLoeschen, beenden: beenden,
    einheiten: einheiten, bestleistung: bestleistung, kgText: kgText, saetzeText: saetzeText
  };
})();
if (typeof module !== 'undefined') module.exports = Logik;
