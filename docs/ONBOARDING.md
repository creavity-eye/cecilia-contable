# Manual de onboarding · Cecilia Contabilidad

## Entrar
1. Abre la plataforma y elige tu usuario.
2. Ves solo los módulos y sedes que tu rol permite.

## Roles
| Rol | Ve | Hace |
|---|---|---|
| **Dueña** | Todo, todas las sedes | Panel, usuarios, sedes, aprobaciones |
| **Contador** | Todos los módulos y valores | Aprueba causaciones, envía a World Office, fija parámetros |
| **Colaborador** | Solo su sede y sus permisos | Sube facturas (XML), registra conteos de inventario; no ve valores del panel |

## Primer día por rol
**Dueña**
1. Panel: ventas, costo y semáforo por sede.
2. Bandeja: lo que espera tu aprobación.
3. Usuarios → crear colaborador → elegir sede y permisos.

**Contador**
1. Facturas → cargar XML → revisar asiento (cuenta, IVA, retención) → aprobar.
2. Integración → enviar aprobadas a World Office → revisar errores.
3. Bancos → conciliar extracto, datáfonos y tarjetas.
4. Impuestos → ICA, avisos y tableros, ReteICA e INC por sede.
5. Nómina → revisar liquidación y asiento por sede.

**Colaborador**
1. Facturas → subir el XML que llegó al correo de la sede.
2. Inventarios → registrar el conteo físico.

## Cargar datos
1. Menú **Cargar datos** → elegir tipo, sede y mes → subir el CSV.
2. Si no tienes el formato, **Descargar plantilla**: trae los encabezados exactos y una fila de ejemplo (se abre en Excel; guardar como CSV UTF-8).
3. Si una fila tiene un error, no se guarda nada y la pantalla dice qué fila corregir. Cargar otra vez el mismo tipo, sede y mes reemplaza lo anterior.
4. La tabla **Qué está cargado** muestra el último mes de cada tipo por sede, quién lo subió y cuándo: ahí se ven los huecos.
5. El colaborador solo ve los tipos de sus permisos (inventarios: ventas por plato, recetas e inventario; bancos: extracto, libros y datáfono; nómina: empleados; compras: pagos) y solo sus sedes. Las ventas y costos del mes los cargan la dueña o el contador.

## Agregar una sede (2 minutos)
1. Sedes → Nueva sede.
2. Nombre, municipio, banco y tarifa ICA (por mil).
3. Guardar: se crea el centro de costo automáticamente y aparece en el panel.
4. Pedir al contador que cree el mismo centro de costo en World Office.

## Reglas
- Ninguna causación llega a World Office sin aprobación del contador.
- Las cifras legales (salario mínimo, UVT, tarifas) son parámetros: fuentes en `docs/FUENTES.md`.
- La nómina electrónica a la DIAN sigue en World Office.
