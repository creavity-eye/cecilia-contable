// Conector a World Office Cloud (plan Enterprise). Verificado contra la spec OpenAPI pública:
//   https://api.worldoffice.cloud/swagger  ·  token: https://developer.worldoffice.cloud/guiaInterfaz.html
// - Base: https://api.worldoffice.cloud/api/v1   - Header: Authorization: "WO <token>"
// - El token se genera en la UI de WO (Configuración → API → cuenta de servicio); uno activo por cuenta, con vencimiento.
// - No hay sandbox: toda petición escribe en la suscripción real. En el concurso corre en modo "simulado",
//   que arma el MISMO payload que se enviaría y lo valida, sin llamar a la API.
//
// Flujo real por documento: resolver ids (tercero, cuentas, centros de costo) → POST /contabilidad/crearDocContable
// → guardar el id devuelto → POST /contabilidad/contabilizaciones. Compras con inventario: /compra/crearCompra.
// La API no tiene clave de idempotencia: antes de reintentar se busca el número interno en listarDocContable.

export interface DocumentoWO { tipoDocumento: string; prefijoNumero: string; fecha: string; tercero: string; concepto: string;
  renglones: { cuenta: string; centroCosto: string; debito: number; credito: number; tercero?: string }[] }
export interface Respuesta { ok: boolean; idWO?: string; error?: string; ms: number; payload?: unknown }

const BASE = process.env.WO_BASE_URL ?? "https://api.worldoffice.cloud/api/v1";
// Ids de catálogo que se leen una vez de WO (listarEmpresas, listarFormasPagoContable) y quedan en variables de entorno.
const EMPRESA_ID = Number(process.env.WO_EMPRESA_ID ?? 1);
const FORMA_PAGO_ID = Number(process.env.WO_FORMA_PAGO_ID ?? 1);

type Filtro = { atributo: string; valor: string };
const pag = (f: Filtro) => ({ pagina: 0, registrosPorPagina: 1, filtros: [{ ...f, tipoFiltro: 1, tipoDato: 0, operador: 0 }] });

export class WorldOfficeClient {
  private cache = new Map<string, number>();
  constructor(private modo: "simulado" | "real" = (process.env.WO_MODO as "real") ?? "simulado") {
    if (this.modo === "real") for (const k of ["WO_TOKEN", "WO_EMPRESA_ID", "WO_FORMA_PAGO_ID"])
      if (!process.env[k]) throw new Error(`Modo real sin ${k}: no se envía nada para no escribir en la empresa equivocada.`);
  }

  validar(d: DocumentoWO): string | null {
    if (!d.tercero) return "Falta el tercero (NIT).";
    if (!d.renglones.length) return "El documento no tiene renglones.";
    if (d.renglones.some((r) => !r.cuenta || !r.centroCosto)) return "Renglón sin cuenta o sin centro de costo.";
    const deb = d.renglones.reduce((a, r) => a + r.debito, 0), cre = d.renglones.reduce((a, r) => a + r.credito, 0);
    if (Math.abs(deb - cre) > 1) return `Débitos (${deb}) y créditos (${cre}) no cuadran.`;
    return null;
  }

  // Cuerpo exacto de POST /contabilidad/crearDocContable (schema CrearDocumentoRecaudosAPI).
  async payload(d: DocumentoWO) {
    const terceroId = await this.id("tercero", d.tercero);
    const asientos = [];
    for (const r of d.renglones) asientos.push({
      cuentaContableId: await this.id("cuenta", r.cuenta),
      centroCostosId: await this.id("cc", r.centroCosto),
      terceroId: r.tercero ? await this.id("tercero", r.tercero) : terceroId,
      valorDebito: r.debito, valorCredito: r.credito, concepto: d.concepto, fechaVencimiento: d.fecha,
      formaPago: { formaPagoId: FORMA_PAGO_ID, numeroDocumento: d.prefijoNumero, fechaVencimiento: d.fecha, terceroId },
    });
    return { documentoTipo: d.tipoDocumento, empresaId: EMPRESA_ID, fecha: d.fecha, terceroId,
      concepto: `${d.concepto} [${d.prefijoNumero}]`, asientos };
  }

  async enviar(d: DocumentoWO): Promise<Respuesta> {
    const t0 = Date.now();
    const err = this.validar(d);
    if (err) return { ok: false, error: err, ms: Date.now() - t0 };
    if (this.modo === "simulado") {
      // Caso real frecuente: proveedor inexistente en WO. En real: GET /terceros/identificacion/{nit} → 404 →
      // POST /terceros/crearTercero → reintento.
      if (d.tercero === "901999000") return { ok: false, error: "Tercero no existe en World Office: se crea en Terceros y se reintenta.", ms: 120 };
      return { ok: true, idWO: `SIM-${d.tipoDocumento}-${Math.abs(hash(d.prefijoNumero)) % 100000}`, ms: 180, payload: await this.payload(d) };
    }
    try {
      const prev = await this.http("POST", "/contabilidad/listarDocContable", pag({ atributo: "concepto", valor: d.prefijoNumero }));
      if (((prev.body as { data?: { content?: unknown[] } })?.data?.content?.length ?? 0) > 0)
        return { ok: true, idWO: "ya existía (no se duplicó)", ms: Date.now() - t0 };
      const payload = await this.payload(d);
      // Crear NO se reintenta en caliente: si la respuesta se pierde, el documento pudo quedar creado.
      // El siguiente envío de la cola lo busca primero con listarDocContable y así no se duplica.
      const r = await this.http("POST", "/contabilidad/crearDocContable", payload, false);
      if (r.status === 409) return { ok: false, error: "World Office: documento duplicado (409).", ms: Date.now() - t0 };
      if (r.status >= 300) return { ok: false, error: `World Office respondió ${r.status}.`, ms: Date.now() - t0 };
      const b = r.body as { data?: { id?: number }; id?: number };
      const id = b?.data?.id ?? b?.id;
      if (id) {
        const c = await this.http("POST", "/contabilidad/contabilizaciones", { documentoId: id }).catch(() => ({ status: 0 }));
        if (c.status === 0 || c.status >= 300) return { ok: true, idWO: `${id} (creado; contabilizar en World Office)`, ms: Date.now() - t0, payload };
      }
      return { ok: true, idWO: String(id ?? ""), ms: Date.now() - t0, payload };
    } catch (e) {
      return { ok: false, error: (e as Error).message, ms: Date.now() - t0 };
    }
  }

  // Solo lectura: lista empresas y verifica que WO_EMPRESA_ID exista. 401 = token inválido o vencido.
  async probar(): Promise<string> {
    if (this.modo === "simulado") return "Modo simulado: no se llama a World Office. Para conectar, definir WO_MODO=real y WO_TOKEN.";
    try {
      const r = await this.http("POST", "/empresas/listarEmpresas", { pagina: 0, registrosPorPagina: 50, filtros: [] });
      if (r.status === 401 || r.status === 403) return "World Office rechazó el token (vencido o inválido). Generar uno nuevo en Configuración → API.";
      if (r.status >= 300) return `World Office respondió ${r.status}.`;
      const lista = ((r.body as { data?: { content?: { id: number; nombre?: string; razonSocial?: string }[] } })?.data?.content) ?? [];
      const e = lista.find((x) => x.id === EMPRESA_ID);
      return e ? `Conexión correcta. Empresa: ${e.razonSocial ?? e.nombre ?? e.id}.` : `Token correcto, pero WO_EMPRESA_ID=${EMPRESA_ID} no está entre las empresas: ${lista.map((x) => `${x.id} ${x.razonSocial ?? x.nombre ?? ""}`).join(", ")}.`;
    } catch (e) { return `Sin conexión con World Office: ${(e as Error).message}`; }
  }

  // Código → id de WO, con caché: tercero por identificación, cuenta por código, centro de costo por código.
  private async id(tipo: "tercero" | "cuenta" | "cc", codigo: string): Promise<number> {
    const k = `${tipo}:${codigo}`;
    if (this.cache.has(k)) return this.cache.get(k)!;
    let v: number;
    if (this.modo === "simulado") v = (Math.abs(hash(k)) % 90000) + 1000;
    else {
      const r = tipo === "tercero" ? await this.http("GET", `/terceros/identificacion/${codigo}`)
        : tipo === "cuenta" ? await this.http("GET", `/cuentasContables/consultaCodigo/${codigo}`)
        : await this.http("POST", "/centrosDeCosto/listarCentroCosto", pag({ atributo: "codigo", valor: codigo }));
      const b = r.body as { data?: { id?: number; content?: { id: number }[] } };
      v = b?.data?.id ?? b?.data?.content?.[0]?.id ?? 0;
      if (!v) throw new Error(`No existe en World Office: ${tipo === "cc" ? "centro de costo" : tipo} ${codigo}.`);
    }
    this.cache.set(k, v); return v;
  }

  private async http(method: string, path: string, body?: unknown, reintentar = true) {
    const token = process.env.WO_TOKEN;
    if (!token) throw new Error("Falta WO_TOKEN (se genera en World Office → Configuración → API).");
    // Timeout de 20 s y 3 intentos con espera ante 429/5xx o caída de red: una lentitud de WO no cuelga la cola.
    let ultimo: unknown;
    for (let intento = 0; intento < 3; intento++) {
      try {
        const res = await fetch(BASE + path, { method, signal: AbortSignal.timeout(20_000),
          headers: { Authorization: `WO ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
        if (reintentar && (res.status === 429 || res.status >= 500) && intento < 2) { await new Promise((ok) => setTimeout(ok, 1500 * (intento + 1))); continue; }
        return { status: res.status, body: await res.json().catch(() => null) };
      } catch (e) { ultimo = e; if (!reintentar) break; await new Promise((ok) => setTimeout(ok, 1500 * (intento + 1))); }
    }
    throw new Error(`World Office no respondió (${(ultimo as Error)?.message ?? "sin respuesta"}).`);
  }
}

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
