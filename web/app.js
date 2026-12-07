/* Interfaz del sistema de inventarios. Depende de src/modelos.js (window.Inventarios). */
(function () {
  'use strict';

  var M = window.Inventarios;

  // ---------- utilidades ----------
  function $(sel) { return document.querySelector(sel); }
  function num(id) {
    var v = document.getElementById(id).value;
    return v === '' ? NaN : Number(v);
  }
  function fmt(v, d) {
    if (!isFinite(v)) return '—';
    return v.toLocaleString('es-MX', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  }
  function money(v) { return '$' + fmt(v, 2); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function niceStep(range, count) {
    var raw = range / count;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag;
    var s = n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10;
    return s * mag;
  }
  function ticks(min, max, count) {
    var step = niceStep(max - min, count);
    var out = [];
    var start = Math.ceil(min / step - 1e-9) * step;
    for (var v = start; v <= max + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
    return { values: out, step: step };
  }
  function tickText(v, step) {
    var d = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
    return fmt(v, d);
  }

  // ---------- gráficas SVG ----------
  var uid = 0;
  function chart(o) {
    var W = 640, H = o.h || 300;
    var m = { l: 62, r: 14, t: 16, b: 44 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    function X(v) { return m.l + (v - o.xmin) / (o.xmax - o.xmin) * iw; }
    function Y(v) { return m.t + ih - (v - o.ymin) / (o.ymax - o.ymin) * ih; }
    var id = 'clip' + (++uid);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label) + '" xmlns="http://www.w3.org/2000/svg">';
    s += '<defs><clipPath id="' + id + '"><rect x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '"/></clipPath></defs>';

    var yt = ticks(o.ymin, o.ymax, 5), xt = ticks(o.xmin, o.xmax, 6);
    yt.values.forEach(function (v) {
      s += '<line class="grid" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>';
      s += '<text x="' + (m.l - 7) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + tickText(v, yt.step) + '</text>';
    });
    xt.values.forEach(function (v) {
      s += '<text x="' + X(v) + '" y="' + (m.t + ih + 17) + '" text-anchor="middle">' + tickText(v, xt.step) + '</text>';
    });
    s += '<line class="axis" x1="' + m.l + '" x2="' + m.l + '" y1="' + m.t + '" y2="' + (m.t + ih) + '"/>';
    s += '<line class="axis" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (m.t + ih) + '" y2="' + (m.t + ih) + '"/>';

    s += '<g clip-path="url(#' + id + ')">';
    if (o.zero) {
      var y0 = Y(0);
      (o.areas || []).forEach(function (a) {
        var pts = a.pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); });
        pts.push(X(a.pts[a.pts.length - 1][0]).toFixed(1) + ',' + y0.toFixed(1));
        pts.push(X(a.pts[0][0]).toFixed(1) + ',' + y0.toFixed(1));
        var cid = id + a.side;
        var ry = a.side === 'up' ? m.t : y0;
        var rh = a.side === 'up' ? y0 - m.t : m.t + ih - y0;
        s += '<clipPath id="' + cid + '"><rect x="' + m.l + '" y="' + ry + '" width="' + iw + '" height="' + Math.max(rh, 0) + '"/></clipPath>';
        s += '<polygon points="' + pts.join(' ') + '" clip-path="url(#' + cid + ')" style="fill:' + a.color + ';fill-opacity:0.18"/>';
      });
      s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y0 + '" y2="' + y0 + '" style="stroke:var(--muted)" stroke-width="1"/>';
    }
    o.series.forEach(function (se) {
      var d = se.pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
      s += '<path d="' + d + '" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="' + (se.width || 2) + '"' +
        (se.dash ? ' stroke-dasharray="' + se.dash + '"' : '') + ' style="stroke:' + se.color + '"/>';
    });
    s += '</g>';

    (o.vlines || []).forEach(function (v) {
      s += '<line x1="' + X(v.x) + '" x2="' + X(v.x) + '" y1="' + m.t + '" y2="' + (m.t + ih) + '" stroke-dasharray="4 3" style="stroke:var(--accent)" stroke-width="1.25"/>';
      var anchor = X(v.x) > W - 120 ? 'end' : 'start';
      var dx = anchor === 'end' ? -6 : 6;
      s += '<text class="ttl" x="' + (X(v.x) + dx) + '" y="' + (m.t + 12) + '" text-anchor="' + anchor + '">' + esc(v.label) + '</text>';
    });
    (o.points || []).forEach(function (p) {
      s += '<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="' + (p.r || 4) + '" style="fill:' + p.color + ';stroke:var(--surface)" stroke-width="1.5"/>';
    });

    s += '<text x="' + (m.l + iw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(o.xlabel) + '</text>';
    s += '<text transform="rotate(-90 13 ' + (m.t + ih / 2) + ')" x="13" y="' + (m.t + ih / 2) + '" text-anchor="middle">' + esc(o.ylabel) + '</text>';
    s += '</svg>';
    return '<div class="chart">' + s + '</div>';
  }

  function legend(items) {
    return '<div class="legend">' + items.map(function (it) {
      return '<div><span class="swatch" style="background:' + it.color + '"></span><span>' + esc(it.name) + '</span>' +
        (it.value != null ? '<span class="v">' + it.value + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }

  function kpi(label, value, unit, main) {
    return '<div class="kpi' + (main ? ' main' : '') + '"><div class="label">' + esc(label) + '</div><div class="value">' + value + '</div><div class="unit">' + esc(unit) + '</div></div>';
  }

  // ---------- vista: lote económico ----------
  var elBase = $('#res-base');
  var ultimoResumen = '';

  var EJEMPLO_BASE = { D: 1000, K: 50, h: 2, c: 10, L: 5, dias: 365, P: 4000, p: 8 };

  function leerBase() {
    var par = { D: num('D'), K: num('K'), h: num('h'), c: num('c') || 0, L: num('L') || 0, dias: num('dias') };
    if ($('#chkP').checked) par.P = num('P');
    if ($('#chkS').checked) par.p = num('p');
    return par;
  }

  function renderBase() {
    var par = leerBase();
    var res;
    try {
      res = M.resolver(par);
    } catch (e) {
      elBase.innerHTML = '<div class="error" role="alert">' + esc(e.message) + '</div>';
      ultimoResumen = '';
      return;
    }
    var conP = par.P !== undefined, conS = par.p !== undefined;
    var verbo = conP ? 'producir' : 'pedir';
    var cs = res.costos;

    var kpis = kpi('Lote óptimo (Q*)', fmt(res.Q, 1), 'unidades', true) +
      kpi('Costo anual total', money(res.costoTotal), par.c > 0 ? 'incluye compra' : 'preparación + conservación' + (conS ? ' + déficit' : '')) +
      kpi('Ciclo', fmt(res.cicloDias, 1), 'días entre ' + (conP ? 'tandas' : 'pedidos')) +
      kpi(conP ? 'Tandas por año' : 'Pedidos por año', fmt(res.pedidosPorAnio, 2), 'veces') +
      kpi('Inventario máximo', fmt(res.Imax, 1), 'unidades');
    if (conS) kpis += kpi('Déficit máximo', fmt(res.faltanteMax, 1), 'unidades pendientes');
    if (conP) kpis += kpi('Tiempo de producción', fmt(res.tiempoProduccionDias, 1), 'días por tanda');
    var rop = res.puntoReorden;
    kpis += kpi('Punto de reorden', fmt(Math.abs(rop), 1), rop >= 0 ? 'unidades en existencia' : 'unidades en déficit al ordenar');

    var lectura = '<p class="lectura">Conviene ' + verbo + ' lotes de <strong>' + fmt(res.Q, 1) + ' unidades</strong> cada <strong>' + fmt(res.cicloDias, 1) +
      ' días</strong> (' + fmt(res.pedidosPorAnio, 2) + ' veces al año). Con ese lote el costo de preparación (' + money(cs.preparacion) +
      ') iguala al de conservación' + (conS ? ' más déficit' : '') + ' (' + money(cs.conservacion + cs.deficit) +
      '), y el costo variable anual es de <strong>' + money(res.costoVariable) + '</strong>.</p>';

    // desglose
    var segs = [
      { name: 'Preparación o pedido', v: cs.preparacion, color: 'var(--c-prep)' },
      { name: 'Conservación', v: cs.conservacion, color: 'var(--c-cons)' }
    ];
    if (conS) segs.push({ name: 'Déficit', v: cs.deficit, color: 'var(--c-def)' });
    if (cs.compra > 0) segs.push({ name: 'Compra', v: cs.compra, color: 'var(--c-compra)' });
    var tot = segs.reduce(function (a, b) { return a + b.v; }, 0);
    var bar = '<div class="bar" role="img" aria-label="Distribución del costo anual">' + segs.map(function (g) {
      return '<span style="width:' + (g.v / tot * 100).toFixed(3) + '%;background:' + g.color + '"></span>';
    }).join('') + '</div>' + legend(segs.map(function (g) {
      return { name: g.name, color: g.color, value: money(g.v) + ' · ' + fmt(g.v / tot * 100, 1) + '%' };
    }));

    // curva de costos
    var curva = M.curva(par, res.Q * 0.2, res.Q * 2.5, 90);
    var series = [
      { name: 'Preparación', color: 'var(--c-prep)', pts: curva.map(function (p) { return [p.Q, p.preparacion]; }), width: 1.75 },
      { name: 'Conservación', color: 'var(--c-cons)', pts: curva.map(function (p) { return [p.Q, p.conservacion]; }), width: 1.75 }
    ];
    if (conS) series.push({ name: 'Déficit', color: 'var(--c-def)', pts: curva.map(function (p) { return [p.Q, p.deficit]; }), width: 1.75 });
    series.push({ name: 'Costo variable total', color: 'var(--fg)', pts: curva.map(function (p) { return [p.Q, p.variable]; }), width: 2.75 });
    var graf1 = chart({
      label: 'Costos anuales según el tamaño del lote',
      xmin: res.Q * 0.2, xmax: res.Q * 2.5, ymin: 0, ymax: res.costoVariable * 2.4,
      series: series,
      vlines: [{ x: res.Q, label: 'Q* = ' + fmt(res.Q, 1) }],
      points: [{ x: res.Q, y: res.costoVariable, color: 'var(--accent)', r: 5 }],
      xlabel: 'Tamaño del lote Q (unidades)', ylabel: 'Costo anual ($)'
    }) + legend(series.map(function (s) { return { name: s.name, color: s.color }; }));

    // perfil de inventario
    var perf = M.perfil(par, res, 3);
    var tmax = perf[perf.length - 1][0];
    var ymaxP = res.Imax > 0 ? res.Imax : 1;
    var yminP = res.faltanteMax > 0 ? -res.faltanteMax : 0;
    var padP = (ymaxP - yminP) * 0.1;
    var graf2 = chart({
      label: 'Nivel de inventario durante tres ciclos',
      xmin: 0, xmax: tmax, ymin: yminP - (yminP < 0 ? padP : 0), ymax: ymaxP + padP,
      zero: true,
      areas: [{ pts: perf, side: 'up', color: 'var(--accent)' }, { pts: perf, side: 'down', color: 'var(--c-def)' }],
      series: [{ name: 'Inventario', color: 'var(--accent)', pts: perf, width: 2.25 }],
      xlabel: 'Tiempo (días)', ylabel: conS ? 'Inventario (negativo = déficit)' : 'Inventario (unidades)',
      h: 260
    });

    // sensibilidad
    var sens = M.sensibilidad(par, [0.5, 0.75, 1, 1.25, 1.5, 2]);
    var tabla = '<div class="tablewrap"><table><thead><tr><th>Lote Q</th><th>% de Q*</th><th>Costo variable anual</th><th>Sobrecosto</th></tr></thead><tbody>' +
      sens.map(function (r) {
        return '<tr' + (r.factor === 1 ? ' class="best"' : '') + '><td>' + fmt(r.Q, 1) + '</td><td>' + fmt(r.factor * 100, 0) + '%</td><td>' +
          money(r.costoVariable) + '</td><td>' + (r.factor === 1 ? '—' : '+' + fmt(r.sobrecosto * 100, 1) + '%') + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    elBase.innerHTML =
      '<div class="panel"><div class="sec-title"><h2>' + esc(res.modelo) + '</h2></div><div class="kpis">' + kpis + '</div>' + lectura + '</div>' +
      '<div class="panel"><div class="sec-title"><h2>Composición del costo anual</h2></div>' + bar + '</div>' +
      '<div class="panel"><div class="sec-title"><h2>Costos según el tamaño del lote</h2><span class="note">El mínimo está en Q*</span></div>' + graf1 + '</div>' +
      '<div class="panel"><div class="sec-title"><h2>Ciclo de inventario</h2><span class="note">Tres ciclos</span></div>' + graf2 + '</div>' +
      '<div class="panel"><div class="sec-title"><h2>Qué pasa si te alejas del óptimo</h2></div>' + tabla + '</div>';

    ultimoResumen = [
      res.modelo,
      'Datos: D=' + fmt(par.D, 2) + ', K=' + fmt(par.K, 2) + ', h=' + fmt(par.h, 2) + (conP ? ', P=' + fmt(par.P, 2) : '') + (conS ? ', p=' + fmt(par.p, 2) : ''),
      'Q* = ' + fmt(res.Q, 2) + ' unidades',
      'Ciclo = ' + fmt(res.cicloDias, 2) + ' días',
      (conP ? 'Tandas' : 'Pedidos') + ' por año = ' + fmt(res.pedidosPorAnio, 2),
      'Inventario máximo = ' + fmt(res.Imax, 2),
      conS ? 'Déficit máximo = ' + fmt(res.faltanteMax, 2) : null,
      'Punto de reorden = ' + fmt(rop, 2),
      'Costo variable anual = ' + money(res.costoVariable),
      'Costo anual total = ' + money(res.costoTotal)
    ].filter(Boolean).join('\n');
  }

  // ---------- vista: descuentos ----------
  var elDesc = $('#res-desc');
  var EJEMPLO_TRAMOS = [{ desde: 0, precio: 10 }, { desde: 500, precio: 9.5 }, { desde: 1000, precio: 9 }];
  var tramos = EJEMPLO_TRAMOS.map(function (t) { return { desde: t.desde, precio: t.precio }; });
  var COLORES = ['var(--c-prep)', 'var(--c-cons)', 'var(--c-def)', 'var(--accent)', 'var(--c-compra)'];

  function dibujarTramos() {
    var cont = $('#tramos');
    cont.innerHTML = tramos.map(function (t, i) {
      return '<div class="tramo">' +
        '<div class="field"><label for="td' + i + '">Desde (unidades)</label><input id="td' + i + '" type="number" min="0" step="any" value="' + t.desde + '" data-i="' + i + '" data-k="desde"></div>' +
        '<div class="field"><label for="tp' + i + '">Precio unitario ($)</label><input id="tp' + i + '" type="number" min="0" step="any" value="' + t.precio + '" data-i="' + i + '" data-k="precio"></div>' +
        '<button class="btn quitar" type="button" data-quitar="' + i + '" aria-label="Quitar tramo ' + (i + 1) + '"' + (tramos.length === 1 ? ' disabled' : '') + '>×</button>' +
        '</div>';
    }).join('');
  }

  function rango(t) {
    return t.hasta === Infinity ? fmt(t.desde, 0) + ' o más' : fmt(t.desde, 0) + ' a ' + fmt(t.hasta, 0);
  }

  function renderDesc() {
    var par = {
      D: num('dD'), K: num('dK'), dias: num('dL'),
      tramos: tramos.map(function (t) { return { desde: t.desde, precio: t.precio }; })
    };
    var v = num('hval');
    if ($('#hmodo').value === 'tasa') par.tasa = v / 100; else par.h = v;
    var res;
    try {
      res = M.descuentos(par);
    } catch (e) {
      elDesc.innerHTML = '<div class="error" role="alert">' + esc(e.message) + '</div>';
      return;
    }
    var b = res.mejor;
    var base = res.tramos[0];

    var kpis = kpi('Lote óptimo (Q*)', fmt(b.Q, 1), 'unidades', true) +
      kpi('Precio unitario', money(b.precio), 'tramo ' + rango(b)) +
      kpi('Costo anual total', money(b.costoTotal), 'compra + pedido + conservación') +
      kpi('Pedidos por año', fmt(res.pedidosPorAnio, 2), 'veces') +
      kpi('Ciclo', fmt(res.cicloDias, 1), 'días entre pedidos');

    var ahorro = base.costoTotal - b.costoTotal;
    var lectura = '<p class="lectura">El menor costo total anual, <strong>' + money(b.costoTotal) + '</strong>, se logra pidiendo <strong>' + fmt(b.Q, 1) +
      ' unidades</strong> al precio de ' + money(b.precio) + ' (tramo ' + rango(b) + '; ' + b.estado + ').' +
      (ahorro > 1e-9 ? ' Frente al precio sin descuento, el ahorro es de <strong>' + money(ahorro) + '</strong> al año.' : '') + '</p>';

    var filas = res.tramos.map(function (t) {
      var esMejor = t.indice === b.indice;
      return '<tr' + (esMejor ? ' class="best"' : '') + '><td>' + (t.indice + 1) + (esMejor ? ' <span class="badge">Mejor</span>' : '') + '</td><td>' + rango(t) + '</td><td>' + money(t.precio) +
        '</td><td>' + money(t.h) + '</td><td>' + fmt(t.Q0, 1) + '</td><td>' + fmt(t.Q, 1) + '</td><td>' + money(t.preparacion) + '</td><td>' + money(t.conservacion) +
        '</td><td>' + money(t.compra) + '</td><td>' + money(t.costoTotal) + '</td><td class="txt">' + esc(t.estado) + '</td></tr>';
    }).join('');
    var tabla = '<div class="tablewrap"><table><thead><tr><th>Tramo</th><th>Cantidad</th><th>Precio</th><th>h</th><th>Q sin límite</th><th>Q evaluado</th><th>Pedido</th><th>Conservación</th><th>Compra</th><th>Total</th><th>Estado</th></tr></thead><tbody>' + filas + '</tbody></table></div>';

    // gráfica
    var qs = res.tramos.map(function (t) { return t.Q; });
    var ultimo = res.tramos[res.tramos.length - 1];
    var xmax = Math.max(b.Q * 1.5, ultimo.desde * 1.6, Math.max.apply(null, qs) * 1.3);
    var xmin = Math.max(1, Math.min.apply(null, res.tramos.map(function (t) { return t.Q0; })) * 0.3);
    var costos = res.tramos.map(function (t) { return t.costoTotal; });
    var lo = Math.min.apply(null, costos), hi = Math.max.apply(null, costos);
    var span = Math.max(hi - lo, 0.02 * lo);
    var series = [], pts = [];
    res.tramos.forEach(function (t, i) {
      var c = M.curvaTramo(par, t, xmin, xmax, 60);
      if (c.length) series.push({ name: 'Tramo ' + (i + 1) + ': ' + money(t.precio), color: COLORES[i % COLORES.length], pts: c.map(function (p) { return [p.Q, p.total]; }), width: 2 });
      pts.push({ x: t.Q, y: t.costoTotal, color: COLORES[i % COLORES.length], r: t.indice === b.indice ? 6 : 4 });
    });
    var graf = chart({
      label: 'Costo total anual por tramo de precio',
      xmin: xmin, xmax: xmax, ymin: lo - 0.25 * span, ymax: hi + 0.5 * span,
      series: series, points: pts,
      vlines: [{ x: b.Q, label: 'Q* = ' + fmt(b.Q, 1) }],
      xlabel: 'Tamaño del pedido Q (unidades)', ylabel: 'Costo total anual ($)'
    }) + legend(series.map(function (s) { return { name: s.name, color: s.color }; })) +
      '<p class="sub" style="margin-top:10px;font-size:0.8rem">El eje vertical no empieza en cero para distinguir los tramos. Cada punto es el mejor pedido posible dentro de su tramo.</p>';

    elDesc.innerHTML =
      '<div class="panel"><div class="sec-title"><h2>Descuentos por cantidad</h2></div><div class="kpis">' + kpis + '</div>' + lectura + '</div>' +
      '<div class="panel"><div class="sec-title"><h2>Comparación por tramo</h2></div>' + tabla + '</div>' +
      '<div class="panel"><div class="sec-title"><h2>Costo total según el pedido</h2></div>' + graf + '</div>';
  }

  // ---------- eventos ----------
  function actualizarCondicionales() {
    $('#condP').hidden = !$('#chkP').checked;
    $('#condS').hidden = !$('#chkS').checked;
  }

  function ponerEjemploBase() {
    Object.keys(EJEMPLO_BASE).forEach(function (k) { document.getElementById(k).value = EJEMPLO_BASE[k]; });
    $('#chkP').checked = false;
    $('#chkS').checked = false;
    actualizarCondicionales();
    renderBase();
  }

  function ponerEjemploDesc() {
    $('#dD').value = 1000; $('#dK').value = 50; $('#dL').value = 365;
    $('#hmodo').value = 'tasa'; $('#hval').value = 20;
    actualizarHmodo();
    tramos = EJEMPLO_TRAMOS.map(function (t) { return { desde: t.desde, precio: t.precio }; });
    dibujarTramos();
    renderDesc();
  }

  function actualizarHmodo() {
    var tasa = $('#hmodo').value === 'tasa';
    $('#hval-label').textContent = tasa ? 'Tasa anual (%)' : 'Conservación (h)';
    $('#hval-hint').textContent = tasa ? 'h = tasa × precio del tramo' : '$ por unidad al año, igual en todos los tramos';
  }

  ['D', 'K', 'h', 'c', 'L', 'dias', 'P', 'p'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', renderBase);
  });
  ['chkP', 'chkS'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', function () { actualizarCondicionales(); renderBase(); });
  });
  $('#ejemplo-base').addEventListener('click', ponerEjemploBase);

  $('#copiar-base').addEventListener('click', function () {
    var msg = $('#copiado-base');
    msg.hidden = false;
    if (!ultimoResumen) { msg.textContent = 'Corrige los datos para generar resultados.'; return; }
    function mostrarTexto() {
      msg.innerHTML = '<textarea readonly rows="9" style="width:100%;font-family:var(--font-num);font-size:0.8rem;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:8px"></textarea>';
      var ta = msg.querySelector('textarea');
      ta.value = ultimoResumen;
      ta.focus();
      ta.select();
    }
    try {
      navigator.clipboard.writeText(ultimoResumen).then(function () {
        msg.textContent = 'Resultados copiados.';
      }, mostrarTexto);
    } catch (e) {
      mostrarTexto();
    }
  });

  ['dD', 'dK', 'dL', 'hval'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', renderDesc);
  });
  $('#hmodo').addEventListener('change', function () { actualizarHmodo(); renderDesc(); });
  $('#ejemplo-desc').addEventListener('click', ponerEjemploDesc);
  $('#add-tramo').addEventListener('click', function () {
    var ult = tramos[tramos.length - 1];
    var desde = Math.max.apply(null, tramos.map(function (t) { return t.desde; })) + 500;
    tramos.push({ desde: desde, precio: Math.round(ult.precio * 0.95 * 100) / 100 });
    dibujarTramos();
    renderDesc();
  });
  $('#tramos').addEventListener('input', function (e) {
    var el = e.target;
    if (!el.dataset || el.dataset.i === undefined) return;
    tramos[Number(el.dataset.i)][el.dataset.k] = el.value === '' ? NaN : Number(el.value);
    renderDesc();
  });
  $('#tramos').addEventListener('click', function (e) {
    var b = e.target.closest('[data-quitar]');
    if (!b || tramos.length === 1) return;
    tramos.splice(Number(b.dataset.quitar), 1);
    dibujarTramos();
    renderDesc();
  });

  // pestañas
  function mostrar(cual) {
    var base = cual === 'base';
    $('#vista-base').hidden = !base;
    $('#vista-desc').hidden = base;
    $('#tab-base').setAttribute('aria-selected', base ? 'true' : 'false');
    $('#tab-desc').setAttribute('aria-selected', base ? 'false' : 'true');
  }
  $('#tab-base').addEventListener('click', function () { mostrar('base'); });
  $('#tab-desc').addEventListener('click', function () { mostrar('desc'); });

  // tema
  $('#tema').addEventListener('click', function () {
    var root = document.documentElement;
    var actual = root.getAttribute('data-theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    root.setAttribute('data-theme', actual === 'dark' ? 'light' : 'dark');
  });

  // arranque
  actualizarCondicionales();
  actualizarHmodo();
  dibujarTramos();
  renderBase();
  renderDesc();
})();
