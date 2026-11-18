# Módulo 8 · Plan de migración a World Office Cloud Enterprise

> Alcance del concurso: **plan**, no ejecución. La plataforma no reemplaza a World Office (WO): lo alimenta. WO sigue siendo el libro oficial, la nómina electrónica a la DIAN y la causación nativa de compras.

## 1. Principio
- **WO = sistema de registro.** La plataforma = reglas por sede, aprobación del contador, conciliación y panel de la dueña.
- **Nada se duplica:** la causación DIAN nativa y la conciliación bancaria de WO se usan tal cual; la plataforma solo agrega lo que WO no hace por sede (reglas por proveedor, centros de costo, inventario por receta, ICA por municipio).

## 2. Fases (6 semanas)
| Semana | Fase | Entregable | Criterio de salida |
|---|---|---|---|
| 1 | Inventario | Plan de cuentas (PUC), terceros, centros de costo y sedes exportados de WO | Conteos cuadran con WO |
| 2 | Mapeo | Tabla proveedor → cuenta → CC por sede; tarifas ICA por municipio | Contador firma la tabla |
| 3 | Carga inicial | Saldos iniciales, inventario de apertura, empleados | Balance de prueba = WO al corte |
| 4 | Paralelo 1 sede | Chapinero opera en la plataforma y en el método actual | Diferencia 0 en el cierre semanal |
| 5 | Paralelo 3 sedes | Chía y El Poblado se suman | Diferencia 0 en las 3 sedes |
| 6 | Corte | Se apaga el método anterior; la plataforma envía a WO por API | Primer cierre mensual sin hojas de cálculo |

## 3. Integración con la API de WO
- REST/JSON con token JWT; límite **500 req/s** (developer.worldoffice.cloud).
- Cliente con **cola, reintentos y estados** (pendiente → enviado → error) ya construido en `lib/worldoffice.ts` (modo simulado).
- Validación previa al envío: tercero existe, cuenta y CC válidos, asiento cuadrado.
- Errores visibles en `/integracion` (ej.: tercero inexistente → el contador lo crea en WO y reenvía).
- **Pendiente:** validar los nombres exactos de los endpoints y campos contra la documentación oficial con un token real del cliente.

## 4. Riesgos y mitigación
| Riesgo | Mitigación |
|---|---|
| Terceros duplicados o con NIT mal digitado | Cruce por NIT con dígito de verificación antes de la carga |
| Tarifas municipales que cambian (ICA Bogotá 13,8 → 12 ‰) | Tarifa como parámetro por sede, editable por el contador |
| Cuantía mínima de retefuente en discusión (10 vs 27 UVT) | Parámetro; el contador lo fija |
| Envío doble a WO | Idempotencia por CUFE / número de documento |
| Pérdida de datos en la migración | Respaldo completo de WO antes de cada fase; reversión por fase |

## 5. Rollback
- Cada fase es reversible: WO no se modifica hasta la semana 6.
- Durante el paralelo, el método actual sigue siendo la fuente oficial.

## 6. Nueva sede después del corte
- Desde `/sedes/nueva`: nombre, municipio, banco y tarifa ICA → se crea el centro de costo y la sede queda en el panel.
- En WO: crear el centro de costo con el mismo código (único paso manual).
