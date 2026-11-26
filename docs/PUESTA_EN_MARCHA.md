# Puesta en marcha: del token a la operación

Tiempo estimado: 1 día de configuración + 2 semanas de marcha en paralelo. Todo se hace en Railway y en World Office; no hay que tocar código.

## 0. Lo que pone Cecilia
- World Office Cloud **plan Enterprise** (la API solo está en ese plan), con la migración desde escritorio terminada.
- Una persona con acceso de administrador en World Office para generar el token.

## 1. Pasar la plataforma a producción (Railway → servicio `cecilia` → Variables)
| Variable | Valor | Para qué |
|---|---|---|
| `SESSION_SECRET` | texto aleatorio de 48+ caracteres | activa el modo producción y firma las sesiones |
| `DATA_DIR` | `/data` | carpeta del volumen persistente (ya creado y montado en `/data`) |
| `OWNER_EMAIL` | correo de la dueña | crea su usuario la primera vez |
| `OWNER_PASSWORD` | 10+ caracteres | contraseña inicial; ella la cambia en *Mi cuenta* |
| `OWNER_NAME` | nombre | opcional |

Antes de activar producción hay que **borrar el `db.json` de la demo** del volumen (o montar un volumen nuevo) para que arranque vacío. Réplicas del servicio: **1** (la base es un archivo con bloqueo en memoria).

## 2. Conectar World Office
1. En World Office: Configuración → API → crear cuenta de servicio → generar token. Anotar la fecha de vencimiento (no puede pasar la de la licencia).
2. En Railway: `WO_MODO=real` y `WO_TOKEN=<token>`.
3. Entrar como dueña → **World Office → Probar conexión (solo lectura)**. La pantalla lista las empresas con su id.
4. Poner `WO_EMPRESA_ID=<id de Cecilia>` y `WO_FORMA_PAGO_ID=<id de la forma de pago contable>` (sale de *listarFormasPagoContable*). Probar de nuevo: debe decir "Conexión correcta".
   Mientras falte cualquiera de esas tres variables, la plataforma **no envía nada** y lo avisa en pantalla.

## 3. Cargar la estructura real
1. **Sedes**: + Sede por cada una, con municipio, centro de costo (el mismo código que en World Office), banco, tarifa ICA del acuerdo municipal y si cobra avisos y tableros.
2. **Usuarios**: contador y colaboradores, con su contraseña inicial y sus permisos.
3. **Reglas de cuenta por proveedor**: el contador revisa la primera factura de cada proveedor y la regla queda guardada.
4. **Parámetros tributarios**: el contador confirma la base mínima de retención en la fuente vigente (10 o 27 UVT) y las tarifas ICA.
5. **Datos del mes** en **Cargar datos** (`/cargas`): por sede y mes, un CSV por tipo (extracto bancario, movimientos en libros, ventas de datáfono, empleados de nómina, ventas por plato, recetas, inventario y conteo físico, pagos a proveedores, ventas y costos del mes). Cada tipo tiene su plantilla descargable. En producción los módulos solo calculan con lo cargado: lo que falte aparece como "Falta cargar … de … para …", nunca con cifras de ejemplo.

## 4. Primer envío controlado
1. Cargar 3 facturas reales de una sede, aprobarlas y enviarlas.
2. Revisar en World Office que los documentos quedaron con la cuenta, el centro de costo, el tercero y los valores correctos.
3. Solo después de eso abrir el resto de sedes.

## 5. Marcha en paralelo (2 semanas)
El contador sigue con su proceso manual y compara. Criterio de aceptación: 2 cierres semanales sin diferencias.

## 6. Operación diaria
- Monitoreo: `GET /api/salud` (responde 200 cuando los datos se pueden leer y escribir; muestra la cola y los errores). Conectarlo a un servicio de monitoreo gratuito.
- Respaldo: automático cada día en `/data/respaldos` (se guardan 30 días) + descarga manual en *Usuarios → Descargar respaldo de datos*.
- Token vencido: *Probar conexión* lo detecta; se genera uno nuevo y se reemplaza `WO_TOKEN`. Los documentos quedan en cola y salen al reintentar.

## Qué se valida el día 1 con el token (World Office no tiene ambiente de pruebas)
- El nombre exacto de los tipos de documento de Cecilia (`listarTipoDocumento`) para facturas, egresos y nómina.
- El filtro de `listarDocContable` que usa el conector para no duplicar.
- Si las facturas con inventario se envían por `compra/crearCompra` en lugar de como documento contable.

Los endpoints están verificados contra la especificación pública (https://api.worldoffice.cloud/swagger); estos tres puntos dependen de cómo tenga configurado World Office Cecilia.
