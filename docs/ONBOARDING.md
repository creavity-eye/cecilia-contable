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

## Agregar una sede (2 minutos)
1. Sedes → Nueva sede.
2. Nombre, municipio, banco y tarifa ICA (por mil).
3. Guardar: se crea el centro de costo automáticamente y aparece en el panel.
4. Pedir al contador que cree el mismo centro de costo en World Office.

## Reglas
- Ninguna causación llega a World Office sin aprobación del contador.
- Las cifras legales (salario mínimo, UVT, tarifas) son parámetros: fuentes en `docs/FUENTES.md`.
- La nómina electrónica a la DIAN sigue en World Office.
