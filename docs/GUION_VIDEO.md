# Guion del video · Concurso Restaurantes Cecilia

**Duración objetivo:** 16 minutos (el máximo es 20).
**Formato:** grabación de pantalla en Riverside con la cámara en una esquina.
**Antes de grabar:**
- Abrir https://cecilia-production.up.railway.app en una ventana de incógnito, con zoom del navegador al 110 %.
- Cerrar las demás pestañas.
- No mostrar Railway ni variables: el brief pide **cero credenciales**.

**Orden:** problema → panel → flujo de una factura → módulos → World Office → sede nueva → manual → costos y cierre.

---

## 1. El problema · 0:00–1:00
**Pantalla:** tu cámara grande, o la pantalla de entrada.
**Dices:**
- Cecilia tiene varias sedes y toda su contabilidad en World Office, pero casi todo se hace a mano y sede por sede.
- Hablamos de facturas, egresos, nómina, inventarios, bancos e impuestos. Es mucho volumen, se presta a errores y cada sede nueva lo empeora.
- Construí una plataforma donde la dueña ve todo, el contador aprueba y lo aprobado llega solo a World Office Cloud.
- Les muestro cómo funciona con tres sedes simuladas: Chapinero, Chía y El Poblado.

## 2. Tres roles · 1:00–2:30
**Pantalla:** la pantalla de entrada, donde se elige el usuario.
**Dices:**
- Hay tres roles.
  - **La dueña** ve y controla todo.
  - **El contador** revisa y aprueba antes de que algo llegue a World Office.
  - **Los colaboradores** solo ven lo que la dueña les habilita.
- En producción se entra con correo y contraseña. Las sesiones van firmadas y el acceso se bloquea tras 5 intentos fallidos.
- En esta demo se elige el usuario para poder mostrarles los tres.

**Haces:**
- Entras como Laura, la colaboradora de Chapinero. Muestras que solo ve Panel, Facturas e Inventarios y ninguna cifra en pesos.
- Sales.

## 3. Panel de la dueña · 2:30–5:00
**Pantalla:** entras como Cecilia (Dueña) y quedas en el panel.
**Dices:**
- Esto es lo primero que ve la dueña: cada sede y el consolidado.
  - Ventas, costo de alimentos, nómina, gastos y margen.
  - Impuestos por pagar: INC, ICA y retención.
  - Saldo en bancos y lo que falta conciliar.
  - Facturas por aprobar y el estado de los envíos a World Office.
- El semáforo dice el porqué. Por ejemplo: "costo de alimentos mayor al 35 %".
- Todo sale de los datos; nada está escrito a mano.

**Haces:** bajas despacio por la página y señalas el semáforo de una sede en ámbar o rojo.

## 4. Usuarios y accesos · 5:00–6:00
**Pantalla:** Usuarios.
**Haces:**
- Creas un colaborador nuevo para la sede Chía, con permiso solo para Inventarios.
- Lo editas y le agregas Bancos.
- Lo suspendes.

**Dices:**
- La dueña crea, edita y elimina accesos sin saber nada técnico.
- Si suspende a alguien, pierde el acceso en ese mismo momento.

## 5. Módulo 1 · Facturas de compra · 6:00–8:00
**Pantalla:** Facturas.
**Dices:**
- Llega la factura electrónica del proveedor, el XML de la DIAN, y se carga aquí.
- La plataforma la lee y propone la causación con la cuenta PUC, el centro de costo de la sede y las retenciones: retención en la fuente por compras y por servicios, como el aseo.
- Las notas crédito restan. Una factura repetida se descarta por su CUFE. Si se sube un archivo que no es una factura, se rechaza.
- El contador revisa y aprueba.

**Haces:**
- Abres una factura y muestras el asiento con débitos y créditos cuadrados.
- La apruebas.

## 6. Módulos 2 a 7 · 8:00–12:00
Unos 40 segundos por módulo. Pasa por cada pantalla y di una sola idea.
- **Egresos:** cada pago se cruza contra la factura que paga. Si alguien paga de más, el excedente queda como anticipo.
- **Nómina:** liquida horas extra, recargos, prestaciones y seguridad social, y el asiento cuadra al peso. La nómina electrónica a la DIAN sigue saliendo de World Office, como pide el brief.
- **Inventarios y compras:** cruza los platos vendidos con las recetas y muestra el consumo teórico frente al saldo, incluidos empaques y aseo. De ahí sale qué comprar, cuánto y para qué sede.
- **Bancos:** concilia el extracto con los libros y separa la comisión y las retenciones del datáfono. Identifica los créditos bancarios y los pagos de tarjeta, y propone causar los gastos bancarios del mes.
- **Impuestos:** calcula el ICA según el municipio de cada sede y avisos y tableros solo donde aplica. También concilia la retención de ICA, la retención en la fuente y el impuesto al consumo.

**Cierre del bloque (30 s) · Cargar datos:**
- **Pantalla:** Cargar datos.
- **Dices:**
  - En la operación real, cada módulo se alimenta de lo que ya tiene el restaurante: el extracto del banco, el reporte del punto de venta, las recetas, el conteo físico y los empleados.
  - Cada carga tiene su plantilla y se rechaza si viene con errores.
  - Si algo falta, la plataforma lo dice en vez de inventar cifras.

## 7. Conexión con World Office Cloud · 12:00–14:00
**Pantalla:** World Office. Abres el desplegable "Cómo se conecta".
**Dices:**
- Lo aprobado pasa a esta cola.
- La conexión está hecha sobre la especificación pública de la API de World Office Cloud.
  - El token se genera en World Office, en la sección API del plan Enterprise.
  - La plataforma traduce el NIT, la cuenta y el centro de costo a los identificadores de World Office.
  - Luego crea el documento contable y lo contabiliza.
- World Office no tiene ambiente de pruebas, así que aquí el envío es simulado. El contenido que se manda es el mismo que en producción.
- **No se duplica nada:**
  - Un doble clic o una caída de la conexión no generan dos documentos: antes de reenviar, la plataforma busca si el documento ya existe.
  - Lo que World Office ya hace, como la recepción DIAN, el acuse de eventos y la nómina electrónica, se queda en World Office.
- El día que entra el token se presiona "Probar conexión", que solo lee. Confirma la empresa sin escribir nada.

**Haces:**
- Presionas "Enviar / reintentar".
- Muestras el documento que queda en error por un proveedor que aún no existe en World Office: el contador ve el error y sabe qué corregir.

## 8. Agregar una sede · 14:00–14:45
**Pantalla:** + Sede.
**Haces:** creas "Cecilia Usaquén", Bogotá, con su tarifa de ICA y avisos y tableros, y vuelves al panel, donde ya aparece.
**Dices:** una sede nueva toma dos minutos y no necesita un desarrollador.

## 9. Módulo 8 · Migración · 14:45–15:30
**Pantalla:** Migración.
**Dices:**
- World Office migra productos, terceros y saldos, pero no el histórico de documentos del escritorio.
- Ese histórico se toma de las exportaciones de Cecilia, se valida que cuadre contra los saldos migrados y queda consultable aquí o cargado en World Office Cloud, según lo que se defina en el contrato.

## 10. Manual, costo y cierre · 15:30–16:30
**Pantalla:** menú **Manual** (el manual de onboarding dentro de la plataforma) y luego el panel.
**Dices:**
- Hay un manual paso a paso para una persona no técnica, dentro de la misma plataforma: cada usuario lo tiene a un clic.
- **Costo mensual:** unos 5 a 8 dólares con tres sedes y 10 a 15 con diez, en Railway. World Office ya lo paga Cecilia.
- **Mantenimiento:** respaldo diario automático y un monitor de salud. Si el token vence, la plataforma lo avisa.
- **Arranque:** el día que entra el token se configura en un día, se hace un primer envío controlado de tres facturas y se corren dos semanas en paralelo con el contador.
- Cierre: "Gracias. La plataforma está lista para conectarse al World Office real de Cecilia."

---

## Antes de grabar, verificar
- [ ] Entrar como Laura: no ve cifras en pesos.
- [ ] El panel muestra las 3 sedes y el semáforo.
- [ ] Hay facturas por aprobar y una con error en la cola.
- [ ] No se ve ninguna credencial, URL de administración ni variable de entorno.
- [ ] Duración total menor a 20 minutos.

**Si la demo quedó con datos de pruebas anteriores**, como sedes o usuarios de ensayo: pedir que se reinicien los datos de demostración antes de grabar.
