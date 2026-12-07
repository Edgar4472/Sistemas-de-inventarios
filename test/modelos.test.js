'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/modelos.js');

const cerca = (a, b, tol = 1e-6) =>
  assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} no es cercano a ${b}`);

test('EOQ clásico: D=1000, K=50, h=2', () => {
  const r = M.resolver({ D: 1000, K: 50, h: 2 });
  cerca(r.Q, Math.sqrt(50000));           // 223.6068
  cerca(r.costoVariable, 2 * Math.sqrt(50000)); // 447.2136
  cerca(r.costos.preparacion, r.costos.conservacion); // en el óptimo son iguales
  cerca(r.pedidosPorAnio, 1000 / r.Q);
  cerca(r.cicloDias, r.Q / 1000 * 365);
  assert.equal(r.modelo, 'EOQ clásico');
});

test('EOQ incluye costo de compra y punto de reorden', () => {
  const r = M.resolver({ D: 1000, K: 50, h: 2, c: 10, L: 5, dias: 365 });
  cerca(r.costoTotal, r.costoVariable + 10000);
  cerca(r.puntoReorden, 1000 / 365 * 5);
});

test('Punto de reorden usa el tiempo de entrega efectivo si L supera el ciclo', () => {
  const r = M.resolver({ D: 1000, K: 50, h: 2, L: 200, dias: 365 }); // ciclo ≈ 81.6 días
  const efectivo = 200 - Math.floor(200 / r.cicloDias) * r.cicloDias;
  cerca(r.puntoReorden, 1000 / 365 * efectivo);
  assert.ok(r.puntoReorden < r.Q);
});

test('Lote de producción: D=1000, P=4000, K=50, h=2', () => {
  const r = M.resolver({ D: 1000, K: 50, h: 2, P: 4000 });
  cerca(r.Q, Math.sqrt(2 * 1000 * 50 / (2 * 0.75))); // 258.1989
  cerca(r.Imax, r.Q * 0.75);
  cerca(r.tiempoProduccionDias, r.Q / 4000 * 365);
  cerca(r.costoVariable, Math.sqrt(2 * 1000 * 50 * 2 * 0.75)); // 387.2983
  assert.equal(r.modelo, 'Lote de producción (EPQ)');
});

test('EOQ con déficit: D=1000, K=50, h=2, p=8', () => {
  const r = M.resolver({ D: 1000, K: 50, h: 2, p: 8 });
  cerca(r.Q, 250);
  cerca(r.Imax, 200);
  cerca(r.faltanteMax, 50);
  cerca(r.costoVariable, 400);
  cerca(r.costos.preparacion, 200);
  cerca(r.costos.conservacion, 160);
  cerca(r.costos.deficit, 40);
  assert.equal(r.modelo, 'EOQ con déficit planeado');
});

test('Déficit muy caro tiende al EOQ clásico', () => {
  const a = M.resolver({ D: 1000, K: 50, h: 2, p: 1e9 });
  const b = M.resolver({ D: 1000, K: 50, h: 2 });
  cerca(a.Q, b.Q, 1e-6);
  assert.ok(a.faltanteMax < 1e-5);
});

test('Producción con déficit: coincide con fórmula cerrada', () => {
  const D = 1000, P = 4000, K = 50, h = 2, p = 8;
  const r = M.resolver({ D, K, h, P, p });
  const Qf = Math.sqrt(2 * D * K * (h + p) / (h * p)) * Math.sqrt(P / (P - D));
  cerca(r.Q, Qf);
  cerca(r.Imax + r.faltanteMax, r.Q * (1 - D / P)); // S + B = Q(1 - D/P)
  cerca(r.costoVariable, Math.sqrt(2 * D * K * h * p / (h + p) * (1 - D / P)));
  assert.equal(r.modelo, 'Lote de producción con déficit planeado');
});

test('El óptimo es mínimo: cualquier otro Q cuesta más', () => {
  const par = { D: 1000, K: 50, h: 2, P: 4000, p: 8 };
  const r = M.resolver(par);
  for (const k of [0.5, 0.8, 0.95, 1.05, 1.2, 2]) {
    assert.ok(M.componentes(par, r.Q * k).variable > r.costoVariable);
  }
});

test('Sensibilidad: Q = 2·Q* sube el costo 25 % en el EOQ', () => {
  const s = M.sensibilidad({ D: 1000, K: 50, h: 2 }, [0.5, 1, 2]);
  cerca(s[0].sobrecosto, 0.25);
  cerca(s[1].sobrecosto, 0);
  cerca(s[2].sobrecosto, 0.25);
});

test('Perfil de inventario: cierra el ciclo y respeta máximos', () => {
  const par = { D: 1000, K: 50, h: 2, p: 8, dias: 365 };
  const r = M.resolver(par);
  const pts = M.perfil(par, r, 2);
  const niveles = pts.map(p => p[1]);
  cerca(Math.max(...niveles), r.Imax);
  cerca(Math.min(...niveles), -r.faltanteMax);
  cerca(pts[pts.length - 1][0], 2 * r.cicloDias);
});

test('Descuentos por cantidad: gana el tramo de 1000 unidades', () => {
  const r = M.descuentos({
    D: 1000, K: 50, tasa: 0.2,
    tramos: [{ desde: 0, precio: 10 }, { desde: 500, precio: 9.5 }, { desde: 1000, precio: 9 }]
  });
  cerca(r.tramos[0].Q, Math.sqrt(2 * 1000 * 50 / 2));
  cerca(r.tramos[0].costoTotal, 10000 + 2 * Math.sqrt(50000));
  cerca(r.tramos[1].Q, 500);
  cerca(r.tramos[1].costoTotal, 9500 + 100 + 475);
  cerca(r.tramos[2].Q, 1000);
  cerca(r.tramos[2].costoTotal, 9000 + 50 + 900);
  assert.equal(r.mejor.indice, 2);
});

test('Descuentos: si el EOQ del tramo cae dentro, se respeta', () => {
  const r = M.descuentos({
    D: 10000, K: 100, h: 2,
    tramos: [{ desde: 1, precio: 5 }, { desde: 100, precio: 4.9 }, { desde: 5000, precio: 4.8 }]
  });
  const q0 = Math.sqrt(2 * 10000 * 100 / 2); // 1000
  cerca(r.tramos[1].Q, q0);
  assert.equal(r.tramos[1].estado, 'óptimo dentro del tramo');
});

test('Validaciones', () => {
  assert.throws(() => M.resolver({ D: 0, K: 50, h: 2 }), RangeError);
  assert.throws(() => M.resolver({ D: 1000, K: 50, h: -1 }), RangeError);
  assert.throws(() => M.resolver({ D: 1000, K: 50, h: 2, P: 900 }), /mayor que la demanda/);
  assert.throws(() => M.resolver({ D: 1000, K: 50, h: 2, p: 0 }), RangeError);
  assert.throws(() => M.descuentos({ D: 1000, K: 50, h: 2, tramos: [] }), RangeError);
  assert.throws(() => M.descuentos({ D: 1000, K: 50, h: 2, tramos: [{ desde: 100, precio: 5 }] }), /primer tramo/);
});
