# Operación — Dropi + Meta

Panel para manejar un negocio de dropshipping en Colombia: pedidos, pauta, flujo de caja y rentabilidad real.

No necesita servidor, base de datos ni instalar nada. Es HTML y JavaScript puro: se publica gratis en GitHub Pages y los datos quedan guardados en tu navegador.

## Las páginas

**Inicio** — El círculo de arriba parte tu ganancia estimada en cuatro: lo que **ya cayó**, lo que está **por caer**, lo que **no va a caer** (cancelados, devueltos y lo que se caiga de lo que va en camino) y el gasto por devolución. Debajo, la plata libre paso a paso, lo importante del período, el ritmo diario y el resumen mes a mes.

**Logística** — Todo lo que tiene que ver con pedidos. Tablero de por entregar, atrasados, novedades y plata en riesgo; cómo se reparten los estados; por qué se traban; desempeño por transportadora y por departamento; y la lista completa con filtros para ver solo los que están en reparto, en oficina, en bodega, con novedad o atrasados. Las tablas se ordenan tocando la columna, se buscan y se bajan en CSV.

**Meta** — En qué se va la pauta. Gasto contra ganancia día por día, y tablas por campaña, por conjunto y por anuncio con CPA, costo por mensaje, cierre, CPM, CTR y ROAS. Los anuncios cuyo CPA pasa tu techo salen marcados en rojo.

**Escalado** — Si este producto aguanta más pauta o no, y hasta dónde. Un semáforo de siete requisitos (entrega, volumen, holgura del CPA, margen, novedades, días de entrega, rentabilidad) con un veredicto claro. Después, cuánta pauta aguanta tu caja: como pagas la pauta hoy pero la ganancia vuelve cuando Dropi entrega, tu saldo pone un techo aparte del margen. La escalera semana a semana subiendo 20%, con cuántos pedidos harías, cuánto vuelve y cuánta caja necesitas en cada escalón. Consejos escritos sobre tus propios números. Y un registro de campañas activas que las diagnostica y te dice a cuál subirle y cuál apagar.

**Calculadora** — Cuánto puedes gastar al día sin trabajar gratis. Calcula tu CPA máximo (el punto donde ganas cero), el reparto de cada peso de margen, tres escenarios de escalado y un simulador para probar combinaciones de pauta, pedidos y tasa de entrega.

**Finanzas** — Arriba, cuánta plata tienes hoy: el saldo del wallet de Dropi, lo que tengas por fuera y lo que está por caer. Luego el **movimiento real del wallet** — no estimado, lo que Dropi de verdad metió y sacó — partido por concepto: ganancia liberada, plata pasada a la tarjeta para pauta, cobros de devolución, retiros y comisiones. Después el flujo de caja con la caja acumulada, el registro de gastos y la rentabilidad mes a mes.

Y dos de servicio: **Datos**, donde sueltas los archivos y haces copia de seguridad, y **Ajustes**, donde armas la pinta de la app — tema base, fondo (negro, carbón, azul noche, café, blanco, hueso, gris), color de acento (diez), fuente, tamaño de letra, redondez de las esquinas y densidad. Ahí mismo están los supuestos del negocio y la lista de lo que falta por terminar.

## Uso diario

1. En Dropi, exporta **órdenes y productos** del rango que quieras.
2. En la app, ve a **Datos** y suelta el archivo. Los pedidos se fusionan por ID: no pierdes histórico aunque el export traiga solo los últimos días.
3. En Dropi abre el movimiento del wallet, selecciona la tabla, cópiala y pégala en Datos. De ahí sale tu saldo real y el costo verdadero de las devoluciones.
4. Opcional: en Meta Ads Manager exporta el informe desglosado por campaña y anuncio y suéltalo también.
5. Registra en **Finanzas** lo que no venga en ningún archivo: suscripciones, gastos sueltos.

## Cómo se calculan las cosas

**Tasa de entrega.** Entregados sobre pedidos con guía generada hace 8 días o más. Los pedidos recientes se excluyen porque todavía están dentro del tiempo normal de entrega y bajarían el número sin razón. Los 8 días se cambian en la Calculadora.

**Ganancia de un pedido.** Total de la orden − precio de proveedor − flete − comisión de plataforma. Campo por campo del export de Dropi.

**Ganancia estimada.** La ya cobrada de los entregados, más la de los que van en camino multiplicada por la tasa de entrega.

**Costo de devolución.** Las devoluciones ya registradas, más las que se esperan de lo que va en camino, por el costo que configures. El export de órdenes trae ese campo en cero mientras Dropi no lo facture, por eso es un supuesto — pero si pegas el movimiento del wallet, la app saca el costo real de los cobros de "entrega no efectiva" y te avisa si tu supuesto está lejos.

**Ciclo de caja.** Los días entre que pagas la pauta y te vuelve esa plata como ganancia entregada. Por defecto sale de tus propios tiempos (de pedido a guía más de guía a entrega) y se puede fijar a mano en Ajustes. Es el número que decide cuánta pauta aguanta tu saldo: con un gasto diario G llegas a financiar G × ciclo antes de que empiece a volver.

**La plata que tengo.** El saldo del último movimiento del wallet (o el que escribas a mano en Datos), más lo que registres por fuera de Dropi.

**Margen de envío.** Lo que queda por pedido después de proveedor y flete, antes de pauta.

**Margen de plata (= CPA máximo).** El margen de envío ajustado por la tasa de entrega, menos devoluciones y herramientas prorrateadas. Es lo que te queda por cada pedido que generas, antes de pagar pauta. Si tu CPA llega ahí, ganas cero.

**Plata libre.** Ganancia estimada menos pauta, herramientas, devoluciones y otros gastos. Los retiros no se restan: eso es plata tuya saliendo, no un costo de operar.

## Publicar en GitHub Pages

```bash
git init
git add .
git commit -m "Panel de operación"
git branch -M main
git remote add origin https://github.com/USUARIO/REPO.git
git push -u origin main
```

Luego en GitHub: **Settings → Pages → Source: Deploy from a branch → main / (root)**. En uno o dos minutos queda en `https://USUARIO.github.io/REPO/`.

## Dónde viven los datos

En el `localStorage` de tu navegador. No se suben a ningún lado. Eso significa que si limpias el caché o cambias de equipo, los pierdes: descarga el respaldo desde **Datos** de vez en cuando.

Para que la app jale los pedidos sola, sin subir el archivo, haría falta un servicio con tus credenciales de Dropi. Se puede agregar después sin tocar el front.

## Estructura

```
index.html
css/app.css
js/
  app.js          enrutador y navegación
  store.js        estado y localStorage
  parse.js        lectura de los exports de Dropi y Meta
  metrics.js      todos los cálculos del negocio
  charts.js       gráficas en SVG, sin librerías
  util.js         formato de pesos, fechas y helpers
  ui.js           banda, tarjetas, tablas ordenables, filtros, círculo filtrable
  wallet.js       movimientos del wallet de Dropi
  look.js         fondos, acentos, fuentes y densidades
  escalado.js     semáforo, capacidad de caja, escalera y consejos
  paginas/        inicio, logistica, meta, escalado, calculadora,
                  finanzas, datos, ajustes
```

Única dependencia externa: [SheetJS](https://sheetjs.com/) por CDN, para leer archivos `.xlsx`.

## Publicar un cambio

Antes de hacer commit, corre:

```bash
python3 release.py
```

Eso le pone un número de versión a cada `import`, para que el navegador descargue el código nuevo en vez de servir la copia que tenía guardada. El número queda visible en Ajustes → Versión.
