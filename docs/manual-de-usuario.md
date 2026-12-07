# Manual de usuario: Sistema de Inventarios Determinísticos

**Interfaz en línea:** https://claude.ai/artifact/D3biLpiHbiGcYDgm9UqoHY
**Competencia específica:** resolver problemas de manejo de inventarios para equilibrar los costos de conservación, preparación y déficit, empleando modelos determinísticos.

---

## 1. Para qué sirve

El sistema calcula cuánto pedir (o producir) y cada cuánto tiempo, de modo que el costo anual del inventario sea el menor posible cuando la demanda es constante y conocida. Resuelve estos casos:

| Caso | Cuándo usarlo |
|---|---|
| **EOQ clásico** | Compras lotes que llegan completos de una sola vez y no admites faltantes. |
| **Lote de producción (EPQ)** | Fabricas tú mismo y el lote se repone poco a poco a una tasa mayor que la demanda. |
| **EOQ con déficit planeado** | Aceptas quedarte sin existencias un tiempo y surtir después los pedidos pendientes, pagando un costo por ello. |
| **Producción con déficit planeado** | Combinación de los dos anteriores. |
| **Descuentos por cantidad** | El proveedor baja el precio unitario al comprar lotes más grandes. |

## 2. Cómo abrirlo

1. Abre el enlace de la interfaz en cualquier navegador moderno (computadora o teléfono). No requiere instalación ni cuenta para usarlo, siempre que el propietario haya compartido el enlace contigo.
2. Alternativa sin internet: abre el archivo `dist/sistema-inventarios.html` del repositorio con doble clic. Las tipografías caen a las del sistema si no hay conexión.
3. El botón **Cambiar tema** alterna entre claro y oscuro.

## 3. Estructura de la pantalla

- **Pestañas superiores:** *Lote económico* y *Descuentos por cantidad*.
- **Panel izquierdo (Datos):** donde capturas los parámetros. Cada cambio recalcula todo al instante.
- **Panel derecho (Resultados):** indicadores, composición del costo, gráficas y tablas.

## 4. Pestaña «Lote económico»

### 4.1 Datos de entrada

| Campo | Símbolo | Unidad | Descripción |
|---|---|---|---|
| Demanda anual | D | unidades/año | Cuántas unidades se consumen o venden al año. |
| Costo de pedido | K | $ por pedido | Costo fijo cada vez que se pide o se prepara una corrida de producción. |
| Conservación | h | $ por unidad al año | Costo de mantener una unidad almacenada un año (almacén, capital, seguro, merma). |
| Costo unitario | c | $ por unidad | Opcional. Solo suma el costo de compra al costo total; no cambia el lote óptimo. |
| Tiempo de entrega | L | días | Opcional. Se usa para el punto de reorden. |
| Días por año | | días | 365, 360 o los días hábiles que uses para convertir años a días. |
| Reposición gradual | P | unidades/año | Activa el casillero y captura la tasa de producción. Debe ser **mayor** que D. |
| Déficit planeado | p | $ por unidad pendiente al año | Activa el casillero y captura lo que cuesta cada unidad faltante por año. |

Los casilleros se combinan libremente: ninguno es el EOQ clásico, solo el primero es el lote de producción, solo el segundo es el EOQ con déficit y ambos activan el modelo combinado. El título del panel de resultados indica qué modelo se está resolviendo.

### 4.2 Qué muestra el panel de resultados

- **Lote óptimo (Q\*):** tamaño de pedido o de tanda que minimiza el costo variable anual.
- **Costo anual total:** preparación + conservación (+ déficit) (+ compra, si capturaste c).
- **Ciclo:** días entre pedidos o tandas.
- **Pedidos (o tandas) por año:** D / Q\*.
- **Inventario máximo:** nivel más alto que alcanza el almacén.
- **Déficit máximo:** mayor cantidad de pedidos pendientes (solo con déficit planeado).
- **Tiempo de producción:** días que dura producir un lote (solo con reposición gradual).
- **Punto de reorden:** nivel al que se debe lanzar el pedido. Si el resultado indica *unidades en déficit*, se ordena cuando ya hay esa cantidad pendiente.
- **Composición del costo anual:** barra con la parte de cada componente.
- **Costos según el tamaño del lote:** curvas de preparación, conservación, déficit y total. El mínimo del total está en Q\*.
- **Ciclo de inventario:** tres ciclos del nivel de inventario; la zona naranja bajo el cero es el déficit.
- **Qué pasa si te alejas del óptimo:** tabla con el sobrecosto de pedir 50 %, 75 %, 125 %, 150 % o 200 % de Q\*. Sirve para ver que el costo es plano cerca del óptimo.
- **Restablecer ejemplo:** regresa a los valores iniciales.
- **Copiar resultados:** copia un resumen en texto. Si el navegador no permite copiar, muestra el texto ya seleccionado para que lo copies tú.

## 5. Pestaña «Descuentos por cantidad»

El proveedor ofrece un precio por tramo y el precio del tramo aplica a **todas** las unidades del pedido.

1. Captura D, K y los **días por año**.
2. Elige cómo se calcula la conservación:
   - *Porcentaje anual del precio:* h = tasa × precio del tramo (lo habitual).
   - *Monto fijo por unidad al año:* el mismo h en todos los tramos.
3. Captura los **tramos**: cada fila tiene la cantidad mínima («Desde») y el precio unitario. El primer tramo debe empezar en 0 o 1. Usa **Agregar tramo** y el botón **×** para modificar la lista.
4. Lee el resultado: el tramo marcado **Mejor** tiene el menor costo total anual. La columna *Estado* explica si el óptimo cae dentro del tramo o si se ajustó al mínimo o al máximo permitido.

## 6. Fundamento matemático

Todos los costos son anuales. Notación: D demanda, K costo de pedido, h costo de conservación, P tasa de producción, p costo de déficit, c precio unitario, Q tamaño de lote, S inventario máximo, B déficit máximo.

Dos cantidades auxiliares unifican los cuatro modelos:

- ρ = 1 − D/P si hay producción gradual; ρ = 1 si no.
- f = p / (h + p) si hay déficit planeado; f = 1 si no.

**Lote óptimo**

Q\* = √( 2·D·K / (h·ρ·f) )

Casos particulares:

| Modelo | Q\* |
|---|---|
| EOQ clásico | √(2DK/h) |
| Lote de producción | √( 2DK / (h(1 − D/P)) ) |
| EOQ con déficit | √(2DK/h) · √((h + p)/p) |
| Producción con déficit | √(2DK/h) · √((h + p)/p) · √(P/(P − D)) |

**Cantidades derivadas**

- Inventario máximo: S = Q\*·ρ·f
- Déficit máximo: B = Q\*·ρ·(1 − f)
- Ciclo: T = Q\*/D (años); en días, T·(días por año)
- Tiempo de producción: t_p = Q\*/P
- Punto de reorden: R = (D/días)·L_ef − B, donde L_ef es el tiempo de entrega descontando los ciclos completos que quepan en él.

**Componentes del costo anual** para un lote Q (con el déficit óptimo para ese Q)

- Preparación: D·K/Q
- Conservación: h·ρ·(Q/2)·f²
- Déficit: p·ρ·(Q/2)·(1 − f)²
- Compra: c·D

En el óptimo, el costo de preparación es igual a la suma de conservación y déficit. Es la idea de «equilibrar» los costos que da nombre a la competencia.

**Descuentos por cantidad (todas las unidades).** Para cada tramo j con precio c_j y rango [a_j, b_j]:

1. h_j = tasa·c_j (o el h fijo).
2. Q⁰_j = √(2DK/h_j).
3. Q_j = Q⁰_j recortado al rango del tramo, es decir, máx(a_j, mín(Q⁰_j, b_j)).
4. Costo total del tramo: C_j = c_j·D + D·K/Q_j + h_j·Q_j/2.
5. Se elige el tramo de menor C_j.

## 7. Ejemplos resueltos

Todos estos valores se verifican con las pruebas automáticas del repositorio.

**Ejemplo 1: EOQ clásico.** D = 1000, K = 50, h = 2, c = 10, L = 5 días.
Q\* = √(2·1000·50/2) = 223.6 unidades; ciclo 81.6 días; 4.47 pedidos al año; costo variable $447.21; costo total $10,447.21; punto de reorden 13.7 unidades.

**Ejemplo 2: lote de producción.** D = 1000, P = 4000, K = 50, h = 2 (activa *Reposición gradual*).
Q\* = 258.2 unidades; inventario máximo 193.6; producir un lote toma 23.6 días; ciclo 94.2 días; costo variable $387.30.

**Ejemplo 3: déficit planeado.** D = 1000, K = 50, h = 2, p = 8 (activa *Déficit planeado*).
Q\* = 250; inventario máximo 200; déficit máximo 50; ciclo 91.25 días; costo variable $400, con $200 de preparación, $160 de conservación y $40 de déficit.

**Ejemplo 4: producción con déficit.** D = 1000, P = 4000, K = 50, h = 2, p = 8 (activa ambos).
Q\* = 288.7; inventario máximo 173.2; déficit máximo 43.3; ciclo 105.4 días; costo variable $346.41.

**Ejemplo 5: descuentos.** D = 1000, K = 50, tasa 20 %; tramos: desde 0 a $10, desde 500 a $9.50, desde 1000 a $9.

| Tramo | Q evaluado | Costo total |
|---|---|---|
| 0 – 499 ($10.00) | 223.6 (óptimo en el tramo) | $10,447.21 |
| 500 – 999 ($9.50) | 500 (sube al mínimo) | $10,075.00 |
| 1000 o más ($9.00) | 1000 (sube al mínimo) | **$9,950.00** |

Conviene pedir 1000 unidades al precio de $9.00 y se ahorran $497.21 al año frente al precio sin descuento.

## 8. Mensajes de error

| Mensaje | Causa y solución |
|---|---|
| «… debe ser un número mayor que cero» | Un campo obligatorio está vacío, en cero o negativo. Captura un valor positivo. |
| «La tasa de producción (P) debe ser mayor que la demanda (D)» | Con P ≤ D nunca se acumula inventario. Aumenta P o desactiva la reposición gradual. |
| «El primer tramo debe comenzar en 0 o 1» | Siempre debe existir un precio para pedidos pequeños. |
| «Dos tramos no pueden empezar en la misma cantidad» | Cambia el valor «Desde» de uno de ellos. |

## 9. Supuestos y límites

- Demanda constante y conocida; no se modelan variaciones aleatorias ni inventario de seguridad.
- El tiempo de entrega es constante.
- Los faltantes, cuando se permiten, se surten después (pedidos pendientes); no hay ventas perdidas.
- El costo de déficit es proporcional al tiempo y a las unidades pendientes.
- Q\* es un valor continuo. Si el producto es indivisible, redondea y consulta la tabla de sensibilidad para ver el efecto.
- En descuentos solo se modela el esquema de *todas las unidades*, no el incremental.

## 10. Ejecución local y pruebas

Requiere Node.js 18 o superior.

```
npm test        # ejecuta las pruebas del motor de cálculo
npm run build   # regenera dist/sistema-inventarios.html
```

## 11. Glosario

- **Costo de preparación o pedido (K):** costo fijo de cada pedido o arranque de producción.
- **Costo de conservación (h):** costo anual de mantener una unidad en inventario.
- **Costo de déficit (p):** costo anual por unidad pendiente de surtir.
- **Lote económico (EOQ):** tamaño de pedido que minimiza el costo total.
- **Punto de reorden:** nivel de inventario que dispara un nuevo pedido.
- **Ciclo:** tiempo entre dos reposiciones consecutivas.
