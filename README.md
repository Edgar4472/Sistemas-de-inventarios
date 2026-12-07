# Sistema de Inventarios Determinísticos

Calculadora web para resolver problemas de manejo de inventarios y equilibrar los costos de conservación, preparación y déficit con modelos determinísticos.

**Interfaz en línea:** https://claude.ai/artifact/D3biLpiHbiGcYDgm9UqoHY
**Manual de usuario:** [docs/manual-de-usuario.md](docs/manual-de-usuario.md) (también en PDF)

## Modelos incluidos

- EOQ clásico
- Lote de producción (EPQ)
- EOQ con déficit planeado
- Lote de producción con déficit planeado
- Descuentos por cantidad (todas las unidades)

## Estructura del repositorio

```
sistema-inventarios/
├── src/modelos.js              Motor de cálculo (sin dependencias, funciona en navegador y Node)
├── web/
│   ├── index.html              Estructura de la interfaz
│   ├── styles.css              Estilos con tema claro y oscuro
│   └── app.js                  Lógica de la interfaz y gráficas SVG
├── test/modelos.test.js        13 pruebas con casos resueltos a mano
├── docs/manual-de-usuario.md   Manual de usuario
├── build.js                    Genera la interfaz en un solo archivo
├── dist/sistema-inventarios.html   Interfaz lista para abrir con doble clic
└── package.json
```

## Uso

Abre `dist/sistema-inventarios.html` en el navegador, o entra al enlace de la interfaz en línea.

Para desarrollar:

```
npm test         # pruebas del motor
npm run build    # regenera dist/
```

Requiere Node.js 18 o superior. No hay dependencias de ejecución.

## Uso del motor desde código

```js
const M = require('./src/modelos.js');

M.resolver({ D: 1000, K: 50, h: 2 });                       // EOQ clásico
M.resolver({ D: 1000, K: 50, h: 2, P: 4000 });              // con producción
M.resolver({ D: 1000, K: 50, h: 2, p: 8 });                 // con déficit
M.resolver({ D: 1000, K: 50, h: 2, P: 4000, p: 8 });        // ambos
M.descuentos({ D: 1000, K: 50, tasa: 0.2,
  tramos: [{ desde: 0, precio: 10 }, { desde: 500, precio: 9.5 }, { desde: 1000, precio: 9 }] });
```

## Licencia

MIT
