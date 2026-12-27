// Start: node kindlegym/logik.test.js
var assert = require('assert');
var L = require('./logik.js');
var T0 = new Date(2026, 11, 27, 18, 40).getTime(), MIN = 60000;
var U = L.PLAN.oka[0], V = L.PLAN.oka[1];
var tests = {
  'Plan: eindeutige Uebungen pro Tag, vollstaendige Werte': function () {
    assert.deepEqual(Object.keys(L.PLAN), L.TAGE.map(function (t) { return t.id; }));
    Object.keys(L.PLAN).forEach(function (t) {
      var ids = L.PLAN[t].map(function (u) {
        assert.ok(L.GERAETE[u.geraet], u.id);
        ['kg', 'wdh', 'saetze', 'pause'].forEach(function (k) { assert.equal(typeof u[k], 'number', u.id + ' ' + k); });
        return u.id;
      });
      assert.equal(new Set(ids).size, ids.length);
    });
  },
  'Erstes Training nimmt Startwerte': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    assert.deepEqual(L.vorgabe(s, U), { kg: U.kg, wdh: U.wdh });
    assert.equal(L.letztesMal(s, U.id), null);
  },
  'Satz speichern setzt Pause und zaehlt': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    L.aendern(s, U, 'kg', 1); L.aendern(s, U, 'wdh', -1);
    assert.equal(L.satzFertig(s, U, T0), true);
    assert.deepEqual(L.saetze(s, U.id), [{ kg: U.kg + 2.5, wdh: U.wdh - 1 }]);
    assert.equal(s.aktiv.pauseBis, T0 + U.pause * 1000);
    assert.equal(L.vorgabe(s, U).kg, U.kg + 2.5);
  },
  'Doppeltipp zaehlt nur einmal': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    L.satzFertig(s, U, T0);
    assert.equal(L.satzFertig(s, U, T0 + 500), false);
    assert.equal(L.saetze(s, U.id).length, 1);
    assert.equal(L.satzFertig(s, U, T0 + MIN), true);
  },
  'Nicht mehr Saetze als geplant': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    for (var i = 0; i < U.saetze + 2; i++) L.satzFertig(s, U, T0 + i * MIN);
    assert.equal(L.saetze(s, U.id).length, U.saetze);
  },
  'Letzten Satz loeschen': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    L.satzFertig(s, U, T0); L.satzLoeschen(s, U);
    assert.equal(L.saetze(s, U.id).length, 0);
    assert.equal(s.aktiv.pauseBis, 0);
    assert.equal(L.satzFertig(s, U, T0 + 500), true);
  },
  'Naechstes Training ist mit letzten Werten vorausgefuellt': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    L.satzFertig(s, U, T0);
    L.aendern(s, U, 'wdh', -2); L.satzFertig(s, U, T0 + MIN);
    L.beenden(s);
    assert.equal(s.aktiv, null); assert.equal(s.verlauf.length, 1);
    L.starten(s, 'oka', T0 + 2 * 86400000);
    assert.equal(L.letztesMal(s, U.id).length, 2);
    assert.equal(L.vorgabe(s, U).wdh, U.wdh);
    L.satzFertig(s, U, T0 + 2 * 86400000);
    assert.equal(L.vorgabe(s, U).wdh, U.wdh - 2);
  },
  'Ausgelassene Uebung behaelt aeltere Werte': function () {
    var s = L.leer(); L.starten(s, 'oka', T0); L.satzFertig(s, U, T0); L.beenden(s);
    L.starten(s, 'oka', T0 + MIN); L.satzFertig(s, V, T0 + MIN); L.beenden(s);
    assert.equal(L.letztesMal(s, U.id).length, 1);
  },
  'Leeres Training landet nicht im Verlauf': function () {
    var s = L.leer(); L.starten(s, 'uka', T0); L.beenden(s);
    assert.equal(s.verlauf.length, 0); assert.equal(s.aktiv, null);
  },
  'Werte bleiben in Grenzen, Dezimalen sauber': function () {
    var s = L.leer(); L.starten(s, 'oka', T0);
    for (var i = 0; i < 300; i++) { L.aendern(s, U, 'kg', -1); L.aendern(s, U, 'wdh', -1); }
    assert.deepEqual(L.vorgabe(s, U), { kg: 0, wdh: 1 });
    L.aendern(s, U, 'kg', 1);
    assert.equal(L.kgText(2.5), '2,5 kg'); assert.equal(L.kgText(60), '60 kg');
    assert.equal(L.kgText(0), 'Körpergewicht');
  },
  'Bestleistung: erst Gewicht, dann Wiederholungen': function () {
    var s = L.leer();
    s.verlauf = [{ tag: 'oka', datum: T0, werte: {} }, { tag: 'oka', datum: T0, werte: {} }];
    s.verlauf[0].werte[U.id] = [{ kg: 60, wdh: 8 }, { kg: 60, wdh: 10 }];
    s.verlauf[1].werte[U.id] = [{ kg: 50, wdh: 15 }];
    assert.deepEqual(L.bestleistung(s, U.id), { kg: 60, wdh: 10 });
    assert.equal(L.bestleistung(s, 'gibtsnicht'), null);
  },
  'Neuladen erhaelt laufendes Training': function () {
    var s = L.leer(); L.starten(s, 'uka', T0); L.aendern(s, L.PLAN.uka[1], 'kg', 1); s.aktiv.index = 1;
    assert.deepEqual(L.laden(JSON.stringify(s)), s);
  },
  'Leerer oder kaputter Speicher stuerzt nicht ab': function () {
    assert.deepEqual(L.laden(null), L.leer());
    ['{kaputt', '5', 'null', '{"verlauf":3}', '[]'].forEach(function (t) { assert.equal(L.laden(t), null, t); });
  },
  'Kettlebell springt durch die vorhandenen Stufen': function () {
    var s = L.leer(), g = L.PLAN.ukb[1], gesehen = []; L.starten(s, 'ukb', T0);
    [1, 1, -1, -1, -1, -1].forEach(function (r) { L.aendern(s, g, 'kg', r); gesehen.push(L.vorgabe(s, g).kg); });
    assert.deepEqual(gesehen, [24, 24, 12, 10, 8, 8]);
  },
  'Naechster Tag laeuft reihum': function () {
    var s = L.leer(), folge = [];
    for (var i = 0; i < 5; i++) {
      var tag = L.naechsterTag(s); folge.push(tag);
      L.starten(s, tag, T0 + i * MIN); L.satzFertig(s, L.PLAN[tag][0], T0 + i * MIN); L.beenden(s);
    }
    assert.deepEqual(folge, ['oka', 'uka', 'okb', 'ukb', 'oka']);
  },
  'Training aus altem Plan wird abgeschlossen statt verworfen': function () {
    var alt = { v: 1, verlauf: [], aktiv: { tag: 'A', datum: T0, index: 0, werte: { kniebeuge: [{ kg: 45, wdh: 8 }] }, entwurf: {}, pauseBis: 0, letzterTipp: 0 } };
    var s = L.laden(JSON.stringify(alt));
    assert.equal(s.aktiv, null); assert.equal(s.verlauf.length, 1);
    assert.equal(L.letztesMal(s, 'kniebeuge')[0].kg, 45);
    assert.equal(L.naechsterTag(s), 'oka'); assert.equal(L.tagName('A'), 'Tag A');
  },
  'Index ausserhalb des Plans wird begrenzt': function () {
    var s = L.leer(); L.starten(s, 'oka', T0); s.aktiv.index = 99;
    assert.equal(L.laden(JSON.stringify(s)).aktiv.index, L.PLAN.oka.length - 1);
  }
};
var fehler = 0;
Object.keys(tests).forEach(function (n) {
  try { tests[n](); console.log('ok   ' + n); } catch (e) { fehler++; console.log('FAIL ' + n + '\n     ' + e.message); }
});
console.log(fehler ? fehler + ' fehlgeschlagen' : 'alle ok');
process.exit(fehler ? 1 : 0);
