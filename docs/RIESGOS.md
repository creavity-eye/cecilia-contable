# Qué puede tumbar la plataforma y cómo está cubierto

| # | Riesgo | Qué pasaría | Cómo está resuelto |
|---|---|---|---|
| 1 | Reinicio o nuevo despliegue | Se perderían los datos | Volumen persistente en `/data`; escritura atómica (archivo temporal + renombrado) |
| 2 | Archivo de datos dañado | La app no arranca | Respaldo diario automático (30 días) + descarga manual; el error dice qué restaurar |
| 3 | Alguien entra sin permiso | Ve o cambia la contabilidad | Correo + contraseña (scrypt), sesión firmada de 12 h, bloqueo tras 5 intentos fallidos; un usuario suspendido pierde el acceso al instante |
| 4 | Un colaborador ve cifras | Fuga de información | Permisos por rol y sede revisados en cada página y en cada acción del servidor |
| 5 | Doble clic en Enviar | Documento duplicado en World Office | Bloqueo del lote; cada documento se marca "enviando" antes de llamar a la API |
| 6 | Se cae la conexión justo al crear | Duplicado al reintentar | Crear no se reintenta en caliente; antes de reenviar se busca el documento en World Office |
| 7 | World Office lento o caído | La cola se cuelga | Límite de 20 s; las lecturas se reintentan 3 veces con espera; lo pendiente queda en cola |
| 8 | Token vencido | No sale nada | *Probar conexión* lo detecta; el error se ve en la cola; se reemplaza la variable y se reintenta |
| 9 | Configuración incompleta | Escribir en la empresa equivocada | Sin `WO_TOKEN`, `WO_EMPRESA_ID` y `WO_FORMA_PAGO_ID` no se envía nada |
| 10 | Proveedor nuevo | World Office rechaza el documento | Se busca el tercero por NIT; si no existe, queda en error visible para que el contador lo cree |
| 11 | Asiento descuadrado | World Office lo rechaza | Se valida débito = crédito antes de enviar; nómina y facturas cuadran al peso |
| 12 | Archivo que no es factura | Registro en cero | Se rechaza con el mensaje "XML no reconocido" |
| 13 | Factura cargada dos veces | Causación doble | Se descarta por CUFE |
| 14 | Cambio de norma tributaria | Retenciones mal calculadas | Tarifas y bases son parámetros que confirma el contador; nada sale sin su aprobación |
| 16 | Cada nuevo despliegue | Unos segundos sin servicio; antes, un correo de Railway de "Deploy Crashed" | Inicio directo con `node` (sin `npm`), una réplica, control de salud en `/api/salud` y reinicio automático si falla. Desplegar fuera del horario de operación |
| 15 | Muchas sedes o varias réplicas | Choques de escritura | Con 1 réplica alcanza hasta ~20 sedes; por encima, pasar a Postgres (6 pasos en COSTOS.md) |

## Lo que no se puede garantizar antes de tener el token
World Office no tiene ambiente de pruebas: toda llamada escribe en la contabilidad real. Por eso el primer envío real es controlado (3 facturas con revisión manual) y la marcha en paralelo dura 2 semanas. Ver PUESTA_EN_MARCHA.md.
