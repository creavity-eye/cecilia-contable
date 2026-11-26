# Costos de hosting en producción · Restaurantes Cecilia

> Fecha: 2026-11-26. **VERIFICADO** = precio oficial con URL consultada ese día. **ESTIMADO** = cálculo propio o dato sin fuente oficial consultada.
> Tasa de cambio usada: **1 USD ≈ 4.000 COP (ESTIMADO**, ajustar a la TRM del día). 1 EUR ≈ 1,08 USD (ESTIMADO).

## Supuestos de carga
- App Next.js 16 + server actions; hoy la base es `data/db.json` (24 KB) en el disco del contenedor.
- 3 sedes: ~10 usuarios, ~1.500 facturas XML/mes, ~200 envíos/día a World Office. 10 sedes: ~30 usuarios, ~5.000 XML/mes.
- Carga muy baja: 0,5 GB de RAM y fracciones de vCPU bastan; la base cabe en < 1 GB durante años (ESTIMADO).
- World Office Cloud ya lo paga el cliente: **$0 adicional**. Límite API 500 req/s (ver `docs/MIGRACION.md`).

## Precios oficiales consultados
- **Railway Hobby:** $5/mes con $5 de uso incluido; RAM ≈ $10/GB-mes, CPU ≈ $20/vCPU-mes, volumen $0,15/GB-mes, egreso $0,05/GB. VERIFICADO — https://railway.com/pricing
- **Neon Free:** 1 GB por proyecto, 100 CU-h/mes, se duerme a los 5 min, historial de 6 h, 1 snapshot manual. **Launch:** pago por uso ($0,106/CU-h, $0,35/GB-mes), "~$15/mes" para una base pequeña. VERIFICADO — https://neon.com/pricing
- **Vercel Pro:** $20/mes por usuario. VERIFICADO — https://vercel.com/pricing. Hobby: solo uso personal / no comercial según sus términos de uso justo (https://vercel.com/docs/limits/fair-use-guidelines; NO verificado en esta consulta) → **no sirve para un cliente que paga**.
- **n8n Cloud Starter:** €20/mes (pago anual), 2.500 ejecuciones/mes. VERIFICADO — https://n8n.io/pricing/
- **Hetzner Cloud:** desde €5,49/mes (Regular Performance, compartido). VERIFICADO — https://www.hetzner.com/cloud/. Backups automáticos de Hetzner = +20 % del servidor (ESTIMADO, dato de su documentación no consultado hoy).
- **Correo entrante:** buzón de Google Workspace que ya existe, leído por IMAP o Gmail API = **$0 incremental** (ESTIMADO: solo si el buzón ya está pagado). Un buzón nuevo dedicado costaría una licencia más de Workspace (precio no verificado hoy).
- **Dominio .co:** ~$25-35/año ≈ **$2-3/mes** (ESTIMADO). Si se usa un subdominio del dominio que ya tiene el cliente: $0.

## Comparativa (USD/mes; COP entre paréntesis)

| Escenario | 3 sedes | 10 sedes | Mantenimiento | Riesgo principal |
|---|---|---|---|---|
| **(a) Railway app + Postgres de Railway** | **$5-8** (20-32 mil) | **$10-15** (40-60 mil) | Muy bajo: deploy desde GitHub, ya corre ahí | Postgres en contenedor: backups los hacemos nosotros (cron `pg_dump`) |
| (b) Vercel Pro + Neon Free/Launch | $20-35 (80-140 mil) | $35-40 (140-160 mil) | Bajo | Hobby prohibido para uso comercial; Neon Free se duerme y casi sin backups; funciones serverless no sirven para leer IMAP en bucle |
| (c) Railway + n8n self-hosted | $12-20 (48-80 mil) | $18-25 (72-100 mil) | Medio: otra app que actualizar y vigilar | n8n duplica lógica que ya está en `lib/worldoffice.ts` |
| (d) Railway (a) + n8n Cloud Starter | $27-30 (108-120 mil) | $27-30+ (2.500 ejec. se quedan cortas a 10 sedes) | Bajo | Tope de ejecuciones; costo fijo en EUR |
| (e) Hetzner VPS + Docker (app + Postgres + Caddy) | $7-8 (28-32 mil) | $7-12 (28-48 mil) | **Alto**: parches del SO, TLS, monitoreo, backups, todo nuestro | Si nadie lo mantiene, se cae y nadie se entera |

Todos los rangos de la tabla son **ESTIMADOS** construidos con los precios VERIFICADOS de arriba. Se suma: dominio $0-3/mes y correo $0 (buzón existente) en todos los escenarios.

### Cómo sale (a) en números
- App Next.js ~0,5 GB RAM promedio ≈ $5 + Postgres ~0,25-0,5 GB ≈ $2,5-5 + CPU casi ociosa ≈ $1-2 → ~$8-12 de uso, de los cuales $5 los cubre la cuota. **Total 3 sedes ≈ $5-8/mes (ESTIMADO).**
- 10 sedes: más RAM en picos de cierre + volumen de backups (< 5 GB ≈ $0,75) → **$10-15/mes (ESTIMADO).**
- Backups: cron diario `pg_dump` → archivo en Google Drive del cliente (ya pagado) o en volumen de Railway. Costo ≈ $0.

## Recomendación: **(a) Railway app + Postgres de Railway**
- **Costo:** el más bajo sin mantenimiento de servidor: **~$5-8/mes (≈ 20-32 mil COP) con 3 sedes; ~$10-15/mes (≈ 40-60 mil COP) con 10 sedes.**
- **Mantenimiento:** ya se despliega en Railway; no hay servidor, SO ni certificados que cuidar.
- **Escalabilidad:** pago por segundo; crecer de 3 a 10 sedes no cambia la arquitectura, solo la factura.
- **Integraciones sin n8n:** el lector de correo (IMAP/Gmail API) y la cola hacia World Office corren como cron/worker en el mismo proyecto, en código que ya existe y se prueba.
- **Riesgo aceptado:** Postgres de Railway no es un servicio administrado con PITR; se mitiga con `pg_dump` diario fuera de Railway y prueba de restauración mensual.
- **Descartado:** (e) es igual de barato pero traslada el riesgo operativo a nosotros; (b) y (d) cuestan 3-5 veces más sin beneficio para esta carga.

## Migración del JSON actual a Postgres
1. Crear el servicio Postgres en el mismo proyecto de Railway; `DATABASE_URL` como variable de referencia (no se copia la clave).
2. Definir el esquema con un ORM ligero (Drizzle o Prisma) a partir de los tipos que hoy usa `lib/db.ts`: sedes, usuarios, facturas, egresos, nómina, inventario, cola de WO.
3. Reescribir `lib/db.ts` detrás de la **misma interfaz** (leer/escribir) para que `actions*.ts` no cambien.
4. Script de carga única: lee `data/db.json` y lo inserta; verificación = conteos por tabla iguales al JSON.
5. Paralelo 1 semana: escribir en ambos y comparar; luego apagar el JSON y dejarlo como respaldo de solo lectura.
6. Activar el `pg_dump` diario + alerta si falla; hacer una restauración de prueba antes de abrir la 2.ª sede.

## Pendiente de verificar
- Términos de Vercel Hobby, precio de backups de Hetzner y licencia de Workspace: no consultados hoy.
- TRM real del día para pasar a COP.
- Consumo real: medir 2 semanas en Railway (panel Usage) y ajustar los rangos.
