// Conector a World Office Cloud (plan Enterprise). API REST + JSON, token JWT
// (gestionarTokenAPILicencia o Configuración → General → API). Docs: developer.worldoffice.cloud
// Modo "simulado" durante el concurso: valida el documento y responde como lo haría la API.
// En producción: WO_MODO=real y WO_TOKEN en variables de entorno; los endpoints se toman de la documentación oficial.

export interface DocumentoWO { tipoDocumento: string; prefijoNumero: string; fecha: string; tercero: string; concepto: string;
  renglones: { cuenta: string; centroCosto: string; debito: number; credito: number; tercero?: string }[] }
export interface Respuesta { ok: boolean; idWO?: string; error?: string; ms: number }

export class WorldOfficeClient {
  constructor(private modo: "simulado" | "real" = (process.env.WO_MODO as "real") ?? "simulado") {}

  validar(d: DocumentoWO): string | null {
    if (!d.tercero) return "Falta el tercero (NIT).";
    if (!d.renglones.length) return "El documento no tiene renglones.";
    if (d.renglones.some((r) => !r.cuenta || !r.centroCosto)) return "Renglón sin cuenta o sin centro de costo.";
    const deb = d.renglones.reduce((a, r) => a + r.debito, 0), cre = d.renglones.reduce((a, r) => a + r.credito, 0);
    if (Math.abs(deb - cre) > 1) return `Débitos (${deb}) y créditos (${cre}) no cuadran.`;
    return null;
  }

  async enviar(d: DocumentoWO): Promise<Respuesta> {
    const t0 = Date.now();
    const err = this.validar(d);
    if (err) return { ok: false, error: err, ms: Date.now() - t0 };
    if (this.modo === "simulado") {
      // Simula el rechazo de un tercero que no existe en WO, caso real frecuente: se crea primero por el módulo Terceros.
      if (d.tercero === "901999000") return { ok: false, error: "Tercero no existe en World Office: crear en Terceros y reintentar.", ms: 120 };
      return { ok: true, idWO: `WO-${d.tipoDocumento}-${Math.abs(hash(d.prefijoNumero)) % 100000}`, ms: 180 };
    }
    throw new Error("Modo real: se habilita con el token de Cecilia en la implementación.");
  }
}

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
