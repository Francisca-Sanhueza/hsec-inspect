# InspectaHSEC

[![CI](https://github.com/Francisca-Sanhueza/hsec-inspect/actions/workflows/ci.yml/badge.svg)](https://github.com/Francisca-Sanhueza/hsec-inspect/actions/workflows/ci.yml)

PWA para registrar **inspecciones HSEC en terreno**, pensada para trabajar **sin conexión**: los datos se guardan en el dispositivo (IndexedDB) y la app completa queda en caché mediante un service worker.

> Proyecto de portafolio. Las plantillas son genéricas y los datos de ejemplo son 100 % sintéticos: no corresponden a ninguna empresa ni reemplazan procedimientos o normativa.

## Qué hace
- Checklists por plantilla (EPP, orden y aseo, trabajos en altura, medio ambiente) con respuestas **Cumple / No cumple / N/A**.
- **Hallazgos** con severidad (baja, media, alta, crítica) y **foto** desde la cámara (se reduce a 1280 px antes de guardarla).
- **Autoguardado** en cada cambio: si se cierra la pestaña, no se pierde nada.
- **Panel** con indicadores calculados localmente: cumplimiento, hallazgos abiertos, críticos, tendencia semanal y cumplimiento por plantilla.
- **Exportación** a JSON (`hsec-inspect/v1`) y CSV de hallazgos, e importación de JSON.
- Instalable en el teléfono (manifiesto + íconos) y con aviso de "sin conexión".

El JSON exportado es el insumo del pipeline [`hsec-automation`](../hsec-automation), que lo valida y genera el reporte semanal.

## Cómo está hecha
| Pieza | Decisión |
|---|---|
| UI | React + TypeScript + Tailwind CSS v4, mobile-first (botones de 48 px mínimo) |
| Diseño | Estilo "hoja de inspección": papel y tinta, un solo amarillo de seguridad, filas con líneas finas en vez de tarjetas, tipografía de señalética (Barlow Condensed, IBM Plex). Tema papel para el sol y tema noche; el estado siempre lleva símbolo o palabra, no solo color |
| Datos | IndexedDB con `idb`; fotos como `Blob` en un almacén aparte |
| Offline | `public/sw.js`: precarga los archivos del build (`precache.json`, generado por un plugin de Vite) y responde desde caché si no hay red |
| Actualizaciones | cada build cambia la versión del service worker (`sw.js?v=<build>`), que limpia cachés antiguos |
| Gráficos | SVG propio, sin librerías |

Cumplimiento = `cumple / (cumple + no cumple)`; los "N/A" no cuentan.

## Usar
```bash
npm install
npm run dev        # desarrollo (sin service worker)
npm run build      # genera dist/
npm run preview    # prueba la versión publicada, con modo sin conexión
npm test           # pruebas de la lógica (Vitest)
```
El service worker solo se registra en el build de producción. Para probar el modo sin conexión: `npm run build && npm run preview`, abre la app, y luego apaga el servidor y recarga.

## Pruebas y CI
La lógica que no depende del navegador tiene 33 pruebas (Vitest): cálculo de cumplimiento (los N/A no cuentan), semanas de lunes a domingo, comparación contra la semana anterior, lista de atención ordenada por severidad y antigüedad, exportación/importación del contrato `hsec-inspect/v1` (ida y vuelta, formatos inválidos, CSV con comillas y comas) y datos de ejemplo deterministas. En cada push y pull request, GitHub Actions corre las pruebas y el build con comprobación de tipos.

No hay pruebas de interfaz ni del service worker: el modo sin conexión se verificó a mano (cargar la versión publicada, apagar el servidor y recargar).

## Calidad medida
Medido el 2 de diciembre de 2026 sobre la versión publicada ([hsec-inspect.vercel.app](https://hsec-inspect.vercel.app)):

| | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
|---|---|---|---|---|
| Móvil | 100 | 100 | 100 | 100 |
| Escritorio | 100 | 100 | 100 | 100 |

Lighthouse solo evalúa la primera pantalla, así que además pasé **axe-core** (WCAG 2.0 a 2.2, A y AA) por 7 pantallas en tema papel y en tema noche: inicio vacío y con datos, panel, datos, nueva inspección, formulario y hoja de hallazgo. Detectó un caso real que Lighthouse no veía: el campo de importar JSON, oculto visualmente, no tenía etiqueta. Quedó corregido y hoy da 0 violaciones en las 14 combinaciones. Esto no reemplaza una prueba con lector de pantalla ni con teclado.

## Limitaciones conocidas
- No hay sincronización con un servidor: el intercambio es por archivo exportado (decisión de alcance del proyecto).
- Las fotos no se incluyen en el JSON exportado.
- Un solo dispositivo por conjunto de datos.

## Ideas siguientes
Sincronización con Supabase, firma del inspector, plantillas editables, informe PDF por inspección.
