# Manual de onboarding · Cecilia Contabilidad

## Entrar
1. Abre la plataforma y entra con tu correo y tu contraseña (en la demo se elige el usuario).
2. La primera vez, cambia tu contraseña en **Mi cuenta**.
3. Solo ves los módulos y las sedes que tu rol permite. Tras 5 intentos fallidos el acceso se bloquea 15 minutos.

## Roles
- **Dueña**: ve todo y todas las sedes. Crea usuarios y sedes.
- **Contador**: ve todos los módulos y valores. Aprueba, envía a World Office y confirma los parámetros tributarios.
- **Colaborador**: solo su sede y los permisos que le dé la dueña. Sube facturas y conteos; no ve cifras en pesos del panel.

## Primer día por rol
**Dueña**
1. **Panel**: ventas, costo de alimentos, nómina, margen, impuestos, bancos y el semáforo de cada sede con su motivo.
2. **Usuarios**: crear al contador y a los colaboradores, con su sede, sus permisos y una contraseña inicial.
3. **+ Sede**: crear cada sede (ver abajo).

**Contador**
1. **Facturas**: cargar el XML de la DIAN, revisar el asiento (cuenta, centro de costo, retenciones) y aprobar.
2. **World Office**: enviar lo aprobado y revisar los errores. Un documento en error dice qué corregir.
3. **Bancos**: conciliar el extracto con los libros, los datáfonos, las tarjetas y los créditos.
4. **Impuestos**: ICA, avisos y tableros, retención de ICA, retención en la fuente e INC por sede.
5. **Nómina**: revisar la liquidación y el asiento de cada sede.

**Colaborador**
1. **Facturas**: subir el XML que llegó al correo de la sede.
2. **Inventarios**: registrar el conteo físico.

## Cargar datos
1. Menú **Cargar datos**: elegir tipo, sede y mes, y subir el CSV.
2. Si no tienes el formato, **Descargar plantilla**: trae los encabezados exactos y una fila de ejemplo. Se abre en Excel; guárdalo como CSV UTF-8.
3. Si una fila tiene un error, no se guarda nada y la pantalla dice qué fila corregir. Cargar otra vez el mismo tipo, sede y mes reemplaza lo anterior.
4. La tabla **Qué está cargado** muestra el último mes de cada tipo por sede, quién lo subió y cuándo: ahí se ven los huecos.
5. Si falta un archivo, el módulo lo dice («Falta cargar … de … para …») en vez de mostrar cifras inventadas.

## Agregar una sede (2 minutos)
1. Menú **+ Sede**.
2. Nombre, municipio, banco, tarifa de ICA (por mil) y si cobra avisos y tableros.
3. Guardar: la sede queda con su centro de costo y aparece en el panel.
4. Pedir al contador que cree el mismo centro de costo en World Office.

## Reglas
- Nada llega a World Office sin la aprobación del contador.
- Lo que World Office ya hace (recepción DIAN, acuse de eventos, nómina electrónica) se sigue haciendo en World Office.
- Las cifras legales (salario mínimo, UVT, tarifas) son parámetros que confirma el contador.
- Respaldo: automático cada día; la dueña también puede descargarlo en **Usuarios → Descargar respaldo de datos**.
