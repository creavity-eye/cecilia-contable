# Mapa de la solución · Restaurantes Cecilia

## Qué es, en una frase
Una plataforma web donde la dueña ve el negocio de cada sede en un panel, el contador aprueba lo contable y los colaboradores cargan facturas e inventarios; lo aprobado se envía a World Office (WO) por API, sin duplicar lo que WO ya hace.

## Arquitectura (simple a propósito)
```
Colaborador ─┐                        ┌─ Panel de la dueña (todas las sedes)
Contador ────┼─► App web (Next.js) ───┤
Dueña ───────┘     │                  └─ 8 módulos por sede
                   │ aprobación del contador
                   ▼
           Cola de envío (reintentos, errores visibles)
                   ▼
           World Office Cloud API  (libro oficial, DIAN, nómina electrónica)
```
- Una sola app y una sola base de datos. Sin n8n: la integración con WO ya vive en `lib/worldoffice.ts` con cola y reintentos. n8n solo sumaría costo y otra pieza que mantener (ver `docs/COSTOS.md`).

## Cumplimiento del brief
| Exigencia | Dónde está |
|---|---|
| 3 roles con permisos por sede | `lib/auth.ts`, `/usuarios` |
| Panel de la dueña (obligatorio) | `/` → `app/page.tsx` + `lib/panel.ts` |
| M1 Facturas XML → causación PUC con retenciones | `/modulos/facturas`, `lib/causacion.ts` |
| M2 Egresos y anticipos | `/modulos/egresos` |
| M3 Nómina por sede | `/modulos/nomina`, `lib/nomina.ts` |
| M4 Compras sugeridas | `/modulos/inventarios` (sugeridos) |
| M5 Inventario por recetas | `/modulos/inventarios` |
| M6 Bancos y conciliación (datáfonos, tarjetas) | `/modulos/bancos`, `lib/conciliacion.ts` |
| M7 Impuestos por sede (ICA, avisos, INC, retenciones) | `/modulos/impuestos` |
| M8 Migración a World Office | `/modulos/migracion`, `docs/MIGRACION.md` |
| API de WO sin duplicar causación DIAN ni conciliación | `/integracion`, `lib/worldoffice.ts` |
| Agregar sedes fácil | `/sedes/nueva` (2 minutos) |
| 3 sedes simuladas | Chapinero (Bogotá), Chía, El Poblado (Medellín) |
| Manual de onboarding | `docs/ONBOARDING.md` |

## Panel de la dueña: qué muestra
Por sede y consolidado: ventas, food cost %, nómina, gastos, margen, impuestos por pagar (INC, ICA neto, retefuente), saldo bancario y partidas sin conciliar, facturas por aprobar, envíos a WO (pendiente / enviado / error), ajustes de inventario, compras sugeridas y un semáforo con el motivo escrito. Todo se calcula desde los datos; nada está escrito a mano.

## Costo para el cliente
- Recomendado: Railway (app + Postgres) ≈ **USD 5-8/mes con 3 sedes**, ≈ **USD 10-15/mes con 10 sedes** (estimado con precios oficiales; detalle y fuentes en `docs/COSTOS.md`).
- World Office ya lo paga el cliente; el correo de facturas usa su buzón actual: $0 adicional.

## Para revisar (decisiones tomadas sin ti)
- Umbrales del semáforo (food cost meta 35 %): son metas de gestión, no ley.
- Saldos bancarios y ventas de las 3 sedes son datos de demostración.
- Cifras legales pendientes de confirmar: ICA de Chía, base mínima de retefuente (10 vs 27 UVT), avisos y tableros 15 %. Son parámetros editables.
- Producción real exige: token real de WO (los endpoints ya están verificados contra la spec pública api.worldoffice.cloud/swagger; WO no tiene sandbox), y pasar la base de JSON a Postgres (6 pasos en `docs/COSTOS.md`).

## Cómo entrar (demo)
- App: https://cecilia-production.up.railway.app → elegir usuario (Dueña, Contador, Colaboradora).
- Código: https://github.com/creavity-eye/cecilia-contable
