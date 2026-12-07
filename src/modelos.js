/*
 * Modelos determinísticos de inventario.
 *
 * Un solo modelo general cubre cuatro casos, según se indiquen o no:
 *   - P (tasa de producción anual): reposición gradual en lugar de lote instantáneo.
 *   - p (costo de déficit por unidad-año): se permite faltante planeado con pedido pendiente.
 *
 *   EOQ clásico ........ sin P, sin p
 *   Lote de producción . con P, sin p
 *   EOQ con déficit .... sin P, con p
 *   Producción + déficit con P, con p
 *
 * Además: descuentos por cantidad (todas las unidades).
 *
 * Todas las tasas y costos son anuales. Los tiempos se devuelven en años y en días.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Inventarios = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function requierePositivo(valor, nombre) {
    if (!Number.isFinite(valor) || valor <= 0) {
      throw new RangeError(nombre + ' debe ser un número mayor que cero.');
    }
  }

  function requiereNoNegativo(valor, nombre) {
    if (!Number.isFinite(valor) || valor < 0) {
      throw new RangeError(nombre + ' debe ser un número mayor o igual que cero.');
    }
  }

  /**
   * Factores que modifican el costo de conservar inventario.
   *   rho: fracción del lote que llega a ser inventario máximo sin faltante (1 - D/P).
   *   fS : proporción del lote-ciclo que se mantiene con inventario positivo (p / (h + p)).
   */
  function factores(par) {
    var rho = 1;
    var fS = 1;
    if (par.P !== undefined && par.P !== null) {
      requierePositivo(par.P, 'La tasa de producción (P)');
      if (par.P <= par.D) {
        throw new RangeError('La tasa de producción (P) debe ser mayor que la demanda (D); de lo contrario nunca se acumula inventario.');
      }
      rho = 1 - par.D / par.P;
    }
    if (par.p !== undefined && par.p !== null) {
      requierePositivo(par.p, 'El costo de déficit (p)');
      fS = par.p / (par.h + par.p);
    }
    return { rho: rho, fS: fS };
  }

  function validarBase(par) {
    requierePositivo(par.D, 'La demanda anual (D)');
    requierePositivo(par.K, 'El costo de preparación o pedido (K)');
    requierePositivo(par.h, 'El costo de conservación (h)');
    requiereNoNegativo(par.c === undefined ? 0 : par.c, 'El costo unitario (c)');
    requiereNoNegativo(par.L === undefined ? 0 : par.L, 'El tiempo de entrega (L)');
    requierePositivo(par.dias === undefined ? 365 : par.dias, 'Los días por año');
  }

  /** Descompone el costo anual para un tamaño de lote Q dado (con faltante óptimo para ese Q). */
  function componentes(par, Q) {
    var f = factores(par);
    var preparacion = par.D * par.K / Q;
    var conservacion = par.h * f.rho * (Q / 2) * f.fS * f.fS;
    var deficit = 0;
    if (par.p !== undefined && par.p !== null) {
      var g = par.h / (par.h + par.p);
      deficit = par.p * f.rho * (Q / 2) * g * g;
    }
    var compra = (par.c || 0) * par.D;
    return {
      preparacion: preparacion,
      conservacion: conservacion,
      deficit: deficit,
      compra: compra,
      variable: preparacion + conservacion + deficit,
      total: preparacion + conservacion + deficit + compra
    };
  }

  /**
   * Resuelve el modelo general.
   * par: { D, K, h, c?, L?, dias?, P?, p? }
   */
  function resolver(par) {
    validarBase(par);
    var dias = par.dias === undefined ? 365 : par.dias;
    var c = par.c || 0;
    var L = par.L || 0;
    var f = factores(par);

    var hEfectivo = par.h * f.rho * f.fS;
    var Q = Math.sqrt(2 * par.D * par.K / hEfectivo);

    var Imax = Q * f.rho * f.fS;
    var faltanteMax = 0;
    if (par.p !== undefined && par.p !== null) {
      faltanteMax = Q * f.rho * (1 - f.fS);
    }

    var Tanios = Q / par.D;
    var Tdias = Tanios * dias;
    var conP = par.P !== undefined && par.P !== null;
    var tProduccion = conP ? (Q / par.P) * dias : null;

    // Punto de reorden: demanda durante el tiempo de entrega efectivo, menos el faltante permitido.
    var Lefectivo = Tdias > 0 ? L - Math.floor(L / Tdias) * Tdias : 0;
    var demandaDiaria = par.D / dias;
    var puntoReorden = demandaDiaria * Lefectivo - faltanteMax;

    var costos = componentes(par, Q);

    var modelo = 'EOQ clásico';
    if (conP && faltanteMax > 0) modelo = 'Lote de producción con déficit planeado';
    else if (conP) modelo = 'Lote de producción (EPQ)';
    else if (faltanteMax > 0) modelo = 'EOQ con déficit planeado';

    return {
      modelo: modelo,
      Q: Q,
      Imax: Imax,
      faltanteMax: faltanteMax,
      cicloAnios: Tanios,
      cicloDias: Tdias,
      pedidosPorAnio: par.D / Q,
      tiempoProduccionDias: tProduccion,
      puntoReorden: puntoReorden,
      costos: costos,
      costoTotal: costos.total,
      costoVariable: costos.variable
    };
  }

  /**
   * Evalúa qué tanto sube el costo variable al desviarse del lote óptimo.
   * factores: lista de multiplicadores de Q*.
   */
  function sensibilidad(par, factoresQ) {
    var res = resolver(par);
    return factoresQ.map(function (k) {
      var Q = res.Q * k;
      var cv = componentes(par, Q).variable;
      return {
        factor: k,
        Q: Q,
        costoVariable: cv,
        sobrecosto: cv / res.costoVariable - 1
      };
    });
  }

  /** Curva de costo vs. tamaño de lote, para graficar. */
  function curva(par, Qmin, Qmax, n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var Q = Qmin + (Qmax - Qmin) * i / (n - 1);
      var c = componentes(par, Q);
      pts.push({ Q: Q, preparacion: c.preparacion, conservacion: c.conservacion, deficit: c.deficit, variable: c.variable, total: c.total });
    }
    return pts;
  }

  /**
   * Perfil del nivel de inventario en el tiempo (en días), para varios ciclos.
   * Los valores negativos representan pedidos pendientes (déficit).
   */
  function perfil(par, res, ciclos) {
    var dias = par.dias === undefined ? 365 : par.dias;
    var D = par.D / dias; // por día
    var conP = par.P !== undefined && par.P !== null;
    var P = conP ? par.P / dias : null;
    var S = res.Imax;
    var B = res.faltanteMax;
    var T = res.cicloDias;
    var pts = [];
    for (var i = 0; i < ciclos; i++) {
      var t0 = i * T;
      if (!conP && B === 0) {
        pts.push([t0, S], [t0 + T, 0]);
      } else if (conP && B === 0) {
        var tp = res.Q / P;
        pts.push([t0, 0], [t0 + tp, S], [t0 + T, 0]);
      } else if (!conP) {
        pts.push([t0, S], [t0 + S / D, 0], [t0 + T, -B]);
        if (i < ciclos - 1) pts.push([t0 + T, S]);
      } else {
        var tProd = res.Q / P;
        pts.push([t0, -B], [t0 + B / (P - D), 0], [t0 + tProd, S], [t0 + tProd + S / D, 0], [t0 + T, -B]);
      }
    }
    return pts;
  }

  /**
   * Descuentos por cantidad (todas las unidades).
   * par: { D, K, tramos: [{ desde, precio }], tasa? , h? , L?, dias? }
   *   - tasa: costo de conservación como fracción anual del precio (h = tasa * precio).
   *   - h:    costo de conservación fijo por unidad-año (si no hay tasa).
   * Para cada tramo se toma el Q óptimo restringido al rango del tramo y se compara el costo total.
   */
  function descuentos(par) {
    requierePositivo(par.D, 'La demanda anual (D)');
    requierePositivo(par.K, 'El costo de preparación o pedido (K)');
    var usaTasa = par.tasa !== undefined && par.tasa !== null;
    if (usaTasa) requierePositivo(par.tasa, 'La tasa de conservación');
    else requierePositivo(par.h, 'El costo de conservación (h)');
    if (!Array.isArray(par.tramos) || par.tramos.length === 0) {
      throw new RangeError('Agrega al menos un tramo de precio.');
    }

    var tramos = par.tramos.map(function (t) {
      return { desde: Number(t.desde), precio: Number(t.precio) };
    }).sort(function (a, b) { return a.desde - b.desde; });

    tramos.forEach(function (t, i) {
      requiereNoNegativo(t.desde, 'La cantidad mínima del tramo ' + (i + 1));
      requierePositivo(t.precio, 'El precio del tramo ' + (i + 1));
      if (i > 0 && t.desde === tramos[i - 1].desde) {
        throw new RangeError('Dos tramos no pueden empezar en la misma cantidad.');
      }
    });
    if (tramos[0].desde > 1) {
      throw new RangeError('El primer tramo debe comenzar en 0 o 1 para cubrir cualquier cantidad pedida.');
    }
    tramos[0].desde = Math.max(tramos[0].desde, 1);

    var evaluados = tramos.map(function (t, i) {
      var hasta = i < tramos.length - 1 ? tramos[i + 1].desde - 1 : Infinity;
      var h = usaTasa ? par.tasa * t.precio : par.h;
      var Q0 = Math.sqrt(2 * par.D * par.K / h);
      var Q = Math.min(Math.max(Q0, t.desde), hasta);
      var estado = 'óptimo dentro del tramo';
      if (Q0 < t.desde) estado = 'se ajusta al mínimo del tramo';
      else if (Q0 > hasta) estado = 'se ajusta al máximo del tramo';
      var preparacion = par.D * par.K / Q;
      var conservacion = h * Q / 2;
      var compra = t.precio * par.D;
      return {
        indice: i,
        desde: t.desde,
        hasta: hasta,
        precio: t.precio,
        h: h,
        Q0: Q0,
        Q: Q,
        estado: estado,
        preparacion: preparacion,
        conservacion: conservacion,
        compra: compra,
        costoTotal: preparacion + conservacion + compra
      };
    });

    var mejor = evaluados.reduce(function (a, b) { return b.costoTotal < a.costoTotal ? b : a; });
    var dias = par.dias === undefined ? 365 : par.dias;
    return {
      tramos: evaluados,
      mejor: mejor,
      pedidosPorAnio: par.D / mejor.Q,
      cicloDias: mejor.Q / par.D * dias
    };
  }

  /** Curva de costo total para un tramo, para graficar. */
  function curvaTramo(par, tramo, Qmin, Qmax, n) {
    var lo = Math.max(tramo.desde, Qmin);
    var hi = Math.min(tramo.hasta, Qmax);
    var pts = [];
    if (hi < lo) return pts;
    for (var i = 0; i < n; i++) {
      var Q = lo + (hi - lo) * i / (n - 1);
      pts.push({ Q: Q, total: par.D * par.K / Q + tramo.h * Q / 2 + tramo.compra });
    }
    return pts;
  }

  return {
    resolver: resolver,
    componentes: componentes,
    sensibilidad: sensibilidad,
    curva: curva,
    perfil: perfil,
    descuentos: descuentos,
    curvaTramo: curvaTramo
  };
});
