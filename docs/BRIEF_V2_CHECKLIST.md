# Brief v2 (noviembre 2026) contra lo construido

| Exige el brief v2 | Estado | Dónde |
|---|---|---|
| Dueño crea, edita y elimina accesos | Hecho (editar añadido en v2) | `/usuarios` |
| Contador revisa y aprueba antes de WO | Hecho (aprobación por CUFE y solo en sedes visibles) | aprobación en cada módulo |
| Colaboradores solo con lo habilitado | Hecho (Facturas exige permiso «Cargar soportes»; el colaborador solo sube XML, sin cifras) | permisos por sede |
| M1 facturas y notas crédito con cuenta, centro de costo y sede | Hecho (retefuente compras 2,5 % y servicios 4 % desde 4 UVT; XML no reconocido se rechaza; facturas de prueba solo la dueña, sin borrar lo aprobado) | `/modulos/facturas` |
| M2 egresos cruzados contra facturas, con anticipos | Hecho (el excedente de un pago queda como anticipo y se cruza después) | `/modulos/egresos` |
| M3 nómina: horas extra, prestaciones, seguridad social; nómina electrónica sigue en WO | Hecho (asiento con aportes del empleador y provisiones, cuadra y suma el costo empresa; intereses de cesantías al 12 %; datos de ejemplo) | `/modulos/nomina` |
| M4 planeación de compras por sede | Hecho | `/modulos/inventarios` |
| M5 inventario: platos vendidos vs saldo; materia prima, aseo y empaques | Hecho (aseo añadido en v2) | `/modulos/inventarios` |
| M6 bancos, datáfonos, tarjetas de crédito, créditos bancarios, gastos bancarios del mes | Hecho (tarjetas y créditos añadidos en v2) | `/modulos/bancos` |
| M7 ICA por municipio, avisos y tableros, reteICA, retefuente, INC | Hecho (avisos y tableros configurable por sede; ventas antes de INC) | `/modulos/impuestos` |
| M8 migración: plan en el video | Hecho | `/modulos/migracion`, `docs/MIGRACION.md` |
| Usar lo que trae WO Cloud Enterprise, no duplicarlo | Hecho | `/integracion` |
| Manual de onboarding para no técnicos, mostrado en el video | Hecho (mostrarlo en el video) | `docs/ONBOARDING.md` |
| Video máximo 20 minutos, sin credenciales | Pendiente (David) | — |
