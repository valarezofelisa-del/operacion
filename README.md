# Operación — Dropi + Meta

Panel para manejar un negocio de dropshipping en Colombia: pedidos, pauta, flujo de caja y rentabilidad real.

No necesita servidor, base de datos ni instalar nada. Es HTML y JavaScript puro: se publica gratis en GitHub Pages y los datos quedan guardados en tu navegador.

## Las 4 páginas

**Inicio** — El círculo de arriba parte tu ganancia estimada en cuatro: lo ya cobrado, lo que está por cobrar, lo ya caído (cancelados y devueltos) y lo que se va a ir en devoluciones. Abajo, lo importante del período (ganado, movido, gastado, tasa de entrega, CPA real, margen), el ritmo diario, la lista de pedidos en camino ordenada del más viejo al más nuevo, y el resumen mes a mes.

**Meta** — En qué se va la pauta. Gasto contra ganancia día por día, y tablas por campaña, por conjunto y por anuncio con CPA, costo por mensaje, cierre, CPM, CTR y ROAS. Los anuncios cuyo CPA pasa tu techo salen marcados en rojo.

**Calculadora** — Cuánto puedes gastar al día sin trabajar gratis. Calcula tu CPA máximo (el punto donde ganas cero), el reparto de cada peso de margen, tres escenarios de escalado y un simulador para probar combinaciones de pauta, pedidos y tasa de entrega.

**Finanzas** — Gastos diarios, flujo de caja con la caja acumulada, en qué se va la plata y la respuesta a la pregunta de fondo: si el negocio es rentable juntando ganancia, gasto y flujo. Aquí también registras pauta, devoluciones y retiros.

Y una quinta, **Datos**, donde sueltas los archivos y haces copia de seguridad.

## Uso diario

1. En Dropi, exporta **órdenes y productos** del rango que quieras.
2. En la app, ve a **Datos** y suelta el archivo. Los pedidos se fusionan por ID: no pierdes histórico aunque el export traiga solo los últimos días.
3. Opcional: en Meta Ads Manager exporta el informe desglosado por campaña y anuncio y suéltalo también.
4. Registra en **Finanzas** lo que no venga en ningún archivo: devoluciones, retiros, gastos sueltos.

## Cómo se calculan las cosas

**Tasa de entrega.** Entregados sobre pedidos con guía generada hace 8 días o más. Los pedidos recientes se excluyen porque todavía están dentro del tiempo normal de entrega y bajarían el número sin razón. Los 8 días se cambian en la Calculadora.

**Ganancia de un pedido.** Total de la orden − precio de proveedor − flete − comisión de plataforma. Campo por campo del export de Dropi.

**Ganancia estimada.** La ya cobrada de los entregados, más la de los que van en camino multiplicada por la tasa de entrega.

**Costo de devolución.** Las devoluciones ya registradas, más las que se esperan de lo que va en camino, por el costo que configures. El export de Dropi trae ese campo en cero mientras no lo facturen, por eso es un supuesto.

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
  paginas/        inicio, meta, calculadora, finanzas, datos
```

Única dependencia externa: [SheetJS](https://sheetjs.com/) por CDN, para leer archivos `.xlsx`.
