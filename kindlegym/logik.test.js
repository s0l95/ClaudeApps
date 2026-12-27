// Start: node kindlegym/logik.test.js
var assert = require('assert');
var L = require('./logik.js');
var T0 = new Date(2026, 11, 27, 18, 40).getTime(), MIN = 60000;
var U = L.PLAN.A[0], V = L.PLAN.A[1];
var tests = {
  'Plan: eindeutige Uebungen pro Tag, vollstaendige Werte': function () {
    ['A', 'B'].forEach(function (t) {
      var ids = L.PLAN[t].map(function (u) {
        ['kg', 'schritt', 'wdh', 'saetze', 'pause'].forEach(function (k) { assert.equal(typeof u[k], 'number', u.id + ' ' + k); });
        return u.id;
      });
      assert.equal(new Set(ids).size, ids.length);
    });
  },
  'Erstes Training nimmt Startwerte': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    assert.deepEqual(L.vorgabe(s, U), { kg: U.kg, wdh: U.wdh });
    assert.equal(L.letztesMal(s, U.id), null);
  },
  'Satz speichern setzt Pause und zaehlt': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    L.aendern(s, U, 'kg', 1); L.aendern(s, U, 'wdh', -1);
    assert.equal(L.satzFertig(s, U, T0), true);
    assert.deepEqual(L.saetze(s, U.id), [{ kg: U.kg + U.schritt, wdh: U.wdh - 1 }]);
    assert.equal(s.aktiv.pauseBis, T0 + U.pause * 1000);
    assert.equal(L.vorgabe(s, U).kg, U.kg + U.schritt);
  },
  'Doppeltipp zaehlt nur einmal': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    L.satzFertig(s, U, T0);
    assert.equal(L.satzFertig(s, U, T0 + 500), false);
    assert.equal(L.saetze(s, U.id).length, 1);
    assert.equal(L.satzFertig(s, U, T0 + MIN), true);
  },
  'Nicht mehr Saetze als geplant': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    for (var i = 0; i < U.saetze + 2; i++) L.satzFertig(s, U, T0 + i * MIN);
    assert.equal(L.saetze(s, U.id).length, U.saetze);
  },
  'Letzten Satz loeschen': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    L.satzFertig(s, U, T0); L.satzLoeschen(s, U);
    assert.equal(L.saetze(s, U.id).length, 0);
    assert.equal(s.aktiv.pauseBis, 0);
    assert.equal(L.satzFertig(s, U, T0 + 500), true);
  },
  'Naechstes Training ist mit letzten Werten vorausgefuellt': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    L.satzFertig(s, U, T0);
    L.aendern(s, U, 'wdh', -2); L.satzFertig(s, U, T0 + MIN);
    L.beenden(s);
    assert.equal(s.aktiv, null); assert.equal(s.verlauf.length, 1);
    L.starten(s, 'A', T0 + 2 * 86400000);
    assert.equal(L.letztesMal(s, U.id).length, 2);
    assert.equal(L.vorgabe(s, U).wdh, U.wdh);
    L.satzFertig(s, U, T0 + 2 * 86400000);
    assert.equal(L.vorgabe(s, U).wdh, U.wdh - 2);
  },
  'Ausgelassene Uebung behaelt aeltere Werte': function () {
    var s = L.leer(); L.starten(s, 'A', T0); L.satzFertig(s, U, T0); L.beenden(s);
    L.starten(s, 'A', T0 + MIN); L.satzFertig(s, V, T0 + MIN); L.beenden(s);
    assert.equal(L.letztesMal(s, U.id).length, 1);
  },
  'Leeres Training landet nicht im Verlauf': function () {
    var s = L.leer(); L.starten(s, 'B', T0); L.beenden(s);
    assert.equal(s.verlauf.length, 0); assert.equal(s.aktiv, null);
  },
  'Werte bleiben in Grenzen, Dezimalen sauber': function () {
    var s = L.leer(); L.starten(s, 'A', T0);
    for (var i = 0; i < 300; i++) { L.aendern(s, U, 'kg', -1); L.aendern(s, U, 'wdh', -1); }
    assert.deepEqual(L.vorgabe(s, U), { kg: 0, wdh: 1 });
    L.aendern(s, U, 'kg', 1);
    assert.equal(L.kgText(2.5), '2,5 kg'); assert.equal(L.kgText(60), '60 kg');
    assert.equal(L.kgText(0), 'Körpergewicht');
  },
  'Bestleistung: erst Gewicht, dann Wiederholungen': function () {
    var s = L.leer();
    s.verlauf = [{ tag: 'A', datum: T0, werte: {} }, { tag: 'A', datum: T0, werte: {} }];
    s.verlauf[0].werte[U.id] = [{ kg: 60, wdh: 8 }, { kg: 60, wdh: 10 }];
    s.verlauf[1].werte[U.id] = [{ kg: 50, wdh: 15 }];
    assert.deepEqual(L.bestleistung(s, U.id), { kg: 60, wdh: 10 });
    assert.equal(L.bestleistung(s, 'gibtsnicht'), null);
  },
  'Neuladen erhaelt laufendes Training': function () {
    var s = L.leer(); L.starten(s, 'B', T0); L.aendern(s, L.PLAN.B[1], 'kg', 1); s.aktiv.index = 1;
    assert.deepEqual(L.laden(JSON.stringify(s)), s);
  },
  'Leerer oder kaputter Speicher stuerzt nicht ab': function () {
    assert.deepEqual(L.laden(null), L.leer());
    ['{kaputt', '5', 'null', '{"verlauf":3}', '[]'].forEach(function (t) { assert.equal(L.laden(t), null, t); });
  },
  'Index ausserhalb des Plans wird begrenzt': function () {
    var s = L.leer(); L.starten(s, 'A', T0); s.aktiv.index = 99;
    assert.equal(L.laden(JSON.stringify(s)).aktiv.index, L.PLAN.A.length - 1);
  }
};
var fehler = 0;
Object.keys(tests).forEach(function (n) {
  try { tests[n](); console.log('ok   ' + n); } catch (e) { fehler++; console.log('FAIL ' + n + '\n     ' + e.message); }
});
console.log(fehler ? fehler + ' fehlgeschlagen' : 'alle ok');
process.exit(fehler ? 1 : 0);
