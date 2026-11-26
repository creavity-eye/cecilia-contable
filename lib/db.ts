// Capa de datos. Un archivo JSON en DATA_DIR (volumen persistente de Railway en producción).
// Escritura atómica (archivo temporal + rename): un corte a mitad de escritura nunca deja el archivo roto.
// Copia de respaldo diaria en DATA_DIR/respaldos (se guardan las últimas 30).
import fs from "node:fs";
import path from "node:path";
import { xmlPrueba, PROVEEDORES_PRUEBA } from "./causacion";
import { hashClave } from "./sesion";

export type Rol = "dueno" | "contador" | "colaborador";
export type Permiso = "soportes" | "inventarios" | "compras" | "nomina" | "bancos" | "impuestos";

export interface Sede {
  id: string; nombre: string; municipio: string; centroCosto: string; banco: string; tarifaIcaPorMil: number;
  cobraAvisos?: boolean; // avisos y tableros (15 % sobre ICA); si falta se asume true
}
export interface Usuario {
  id: string; nombre: string; email: string; rol: Rol; sedes: string[]; permisos: Permiso[]; activo: boolean;
  clave?: string; // hash scrypt (solo producción)
}
export interface VentaMes { sedeId: string; mes: string; ventas: number; costoAlimento: number; nomina: number; gastos: number;
  reteIca?: number; reteFuente?: number } // retenciones que le practicaron a la sede (solo producción, de la carga del mes)
// Datos reales cargados por CSV (ver lib/cargas.ts): por tipo → sede → mes (AAAA-MM). Una carga nueva reemplaza la del mismo mes.
export type Fila = Record<string, string | number | string[] | null>;
export interface Carga { filas: Fila[]; cargadoPor: string; fecha: string }
export interface Pendiente { id: string; sedeId: string; modulo: string; descripcion: string; valor: number; estado: "por_aprobar" | "aprobado" | "enviado_wo" | "error" }
export interface DB { sedes: Sede[]; usuarios: Usuario[]; ventas: VentaMes[]; pendientes: Pendiente[];
  cargas?: Record<string, Record<string, Record<string, Carga>>>; xmlCargados?: { sedeId: string; xml: string; aprobado?: boolean; enviando?: string; envio?: { ok: boolean; idWO?: string; error?: string; fecha: string; intentos: number } }[] }

const DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
const FILE = path.join(DIR, "db.json");

// Generador determinista (misma semilla = mismos datos en cada demo)
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

// Tarifas ICA: PENDIENTE de verificar contra acuerdos municipales antes del video (valores de ejemplo).
const SEDES_BASE: Sede[] = [
  { id: "s1", nombre: "Cecilia Chapinero", municipio: "Bogotá", centroCosto: "CC-101", banco: "Bancolombia", tarifaIcaPorMil: 13.8, cobraAvisos: true },
  { id: "s2", nombre: "Cecilia Chía", municipio: "Chía", centroCosto: "CC-102", banco: "Davivienda", tarifaIcaPorMil: 10, cobraAvisos: true },
  { id: "s3", nombre: "Cecilia El Poblado", municipio: "Medellín", centroCosto: "CC-103", banco: "Bancolombia", tarifaIcaPorMil: 10, cobraAvisos: true },
];

export function generarVentas(sede: Sede, idx: number): VentaMes[] {
  const r = rng(100 + idx);
  return ["2026-08", "2026-09", "2026-10"].map((mes) => {
    const ventas = Math.round((180 + r() * 120) * 1e6);
    return { sedeId: sede.id, mes, ventas,
      costoAlimento: Math.round(ventas * (0.3 + r() * 0.08)),
      nomina: Math.round(ventas * (0.22 + r() * 0.06)),
      gastos: Math.round(ventas * (0.12 + r() * 0.05)) };
  });
}

// Descripciones realistas por módulo para la bandeja de aprobación del demo.
const DOCS: Record<string, string[]> = {
  "Egresos": ["Comprobante de egreso a Carnes del Sabana", "Anticipo a Empaques Andinos", "Pago servicios públicos"],
  "Nómina": ["Liquidación 2ª quincena de octubre", "Horas extra y dominicales del mes", "Liquidación de contrato"],
  "Inventarios": ["Ajuste por merma de carne de res", "Ajuste conteo físico de papa", "Traslado de insumos entre sedes"],
  "Conciliación bancaria": ["Causar GMF 4x1000 del mes", "Causar comisión de datáfono", "Abono sin soporte en libros"],
  "Impuestos": ["Borrador declaración INC bimestral", "Borrador ICA del periodo", "Retenciones practicadas del mes"],
  "Facturas de compra": ["Proveedor nuevo sin regla de cuenta", "Nota crédito por devolución", "Factura con diferencia de IVA"],
};

function seed(): DB {
  const modulos = Object.keys(DOCS);
  const r = rng(7);
  const pendientes: Pendiente[] = [];
  SEDES_BASE.forEach((s) => modulos.forEach((m, j) => {
    const n = 1 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) pendientes.push({ id: `p-${s.id}-${j}-${k}`, sedeId: s.id, modulo: m,
      descripcion: `${m} · ${DOCS[m][k % DOCS[m].length]}`, valor: Math.round(3e5 + r() * 7.5e6),
      estado: r() > 0.85 ? "error" : "por_aprobar" });
  }));
  // Facturas XML de prueba por sede con estados mezclados: enviadas a WO, en cola, con error y por aprobar.
  const xmlCargados: NonNullable<DB["xmlCargados"]> = [];
  SEDES_BASE.forEach((s, i) => {
    PROVEEDORES_PRUEBA.forEach(([nit, nom], j) => {
      const n = i * 10 + j; const xml = xmlPrueba(n, nit, nom, 800000 + ((n * 373211) % 4200000));
      // Chía aún no aprueba la factura del proveedor nuevo; en las otras sedes WO la rechaza (tercero inexistente).
      if (i === 1 && nit === "901999000") { xmlCargados.push({ sedeId: s.id, xml }); return; }
      const ok = nit !== "901999000";
      const envio = j < 2 || !ok ? { ok, idWO: ok ? `WO-FC-${10400 + n}` : undefined, error: ok ? undefined : "Tercero no existe en World Office: crear en Terceros y reintentar.", fecha: "2026-10-28T15:00:00.000Z", intentos: ok ? 1 : 2 } : undefined;
      xmlCargados.push({ sedeId: s.id, xml, aprobado: j !== 3, envio });
    });
    xmlCargados.push({ sedeId: s.id, xml: xmlPrueba(50 + i, "900333444", "Fruver La Huerta SAS", 1_150_000 + i * 240_000) });
  });
  xmlCargados.push({ sedeId: "s1", xml: xmlPrueba(99, "900111222", "Carnes del Sabana SAS", 350000, true), aprobado: true });
  return {
    sedes: SEDES_BASE,
    usuarios: [
      { id: "u1", nombre: "Cecilia (Dueña)", email: "duena@cecilia.test", rol: "dueno", sedes: ["*"], permisos: [], activo: true },
      { id: "u2", nombre: "Andrés (Contador)", email: "contador@cecilia.test", rol: "contador", sedes: ["*"], permisos: [], activo: true },
      { id: "u3", nombre: "Laura (Admin. Chapinero)", email: "laura@cecilia.test", rol: "colaborador", sedes: ["s1"], permisos: ["soportes", "inventarios"], activo: true },
    ],
    ventas: SEDES_BASE.flatMap(generarVentas),
    pendientes,
    xmlCargados,
  };
}

// Base de producción: sin datos de prueba. La dueña inicial sale de OWNER_EMAIL / OWNER_PASSWORD (solo la primera vez).
function seedProduccion(): DB {
  const email = (process.env.OWNER_EMAIL || "").toLowerCase().trim();
  const clave = process.env.OWNER_PASSWORD || "";
  if (!email || clave.length < 10) throw new Error("Primera puesta en marcha: definir OWNER_EMAIL y OWNER_PASSWORD (mínimo 10 caracteres).");
  return { sedes: [], ventas: [], pendientes: [], xmlCargados: [],
    usuarios: [{ id: "u1", nombre: process.env.OWNER_NAME || "Dueña", email, rol: "dueno", sedes: ["*"], permisos: [], activo: true, clave: hashClave(clave) }] };
}
function esDemo() { return process.env.DEMO === "1" || !process.env.SESSION_SECRET; }

export function leerDB(): DB {
  if (!fs.existsSync(FILE)) guardarDB(esDemo() ? seed() : seedProduccion());
  const txt = fs.readFileSync(FILE, "utf8");
  try { return JSON.parse(txt); }
  catch { throw new Error("db.json dañado: restaurar el último respaldo de " + path.join(DIR, "respaldos")); }
}
export function guardarDB(db: DB) {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
  respaldoDiario();
}
function respaldoDiario() {
  try {
    const rd = path.join(DIR, "respaldos"); fs.mkdirSync(rd, { recursive: true });
    const hoy = path.join(rd, `db-${new Date().toISOString().slice(0, 10)}.json`);
    if (!fs.existsSync(hoy)) fs.copyFileSync(FILE, hoy);
    const todos = fs.readdirSync(rd).filter((f) => f.startsWith("db-")).sort();
    for (const f of todos.slice(0, Math.max(0, todos.length - 30))) fs.unlinkSync(path.join(rd, f));
  } catch { /* el respaldo nunca debe tumbar una escritura */ }
}
// Lectura-modificación-escritura serializada dentro del proceso: dos clics simultáneos no se pisan.
let cola: Promise<unknown> = Promise.resolve();
export function conDB<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const p = cola.then(async () => { const db = leerDB(); const r = await fn(db); guardarDB(db); return r; });
  cola = p.catch(() => undefined);
  return p;
}
export function rutaDatos() { return DIR; }
export function reiniciarDB() { guardarDB(seed()); }

export function sedesVisibles(u: Usuario, db: DB) {
  return u.sedes.includes("*") ? db.sedes : db.sedes.filter((s) => u.sedes.includes(s.id));
}
