// Capa de datos del demo. Persistencia en data/db.json (en producción: Supabase/Postgres con RLS).
import fs from "node:fs";
import path from "node:path";

export type Rol = "dueno" | "contador" | "colaborador";
export type Permiso = "soportes" | "inventarios" | "compras" | "nomina" | "bancos" | "impuestos";

export interface Sede {
  id: string; nombre: string; municipio: string; centroCosto: string; banco: string; tarifaIcaPorMil: number;
}
export interface Usuario {
  id: string; nombre: string; email: string; rol: Rol; sedes: string[]; permisos: Permiso[]; activo: boolean;
}
export interface VentaMes { sedeId: string; mes: string; ventas: number; costoAlimento: number; nomina: number; gastos: number }
export interface Pendiente { id: string; sedeId: string; modulo: string; descripcion: string; valor: number; estado: "por_aprobar" | "aprobado" | "enviado_wo" | "error" }
export interface DB { sedes: Sede[]; usuarios: Usuario[]; ventas: VentaMes[]; pendientes: Pendiente[]; xmlCargados?: { sedeId: string; xml: string; aprobado?: boolean; envio?: { ok: boolean; idWO?: string; error?: string; fecha: string; intentos: number } }[] }

const FILE = process.env.VERCEL ? "/tmp/cecilia-db.json" : path.join(process.cwd(), "data", "db.json");

// Generador determinista (misma semilla = mismos datos en cada demo)
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

// Tarifas ICA: PENDIENTE de verificar contra acuerdos municipales antes del video (valores de ejemplo).
const SEDES_BASE: Sede[] = [
  { id: "s1", nombre: "Cecilia Chapinero", municipio: "Bogotá", centroCosto: "CC-101", banco: "Bancolombia", tarifaIcaPorMil: 13.8 },
  { id: "s2", nombre: "Cecilia Chía", municipio: "Chía", centroCosto: "CC-102", banco: "Davivienda", tarifaIcaPorMil: 10 },
  { id: "s3", nombre: "Cecilia El Poblado", municipio: "Medellín", centroCosto: "CC-103", banco: "Bancolombia", tarifaIcaPorMil: 10 },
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

function seed(): DB {
  const modulos = ["Facturas de compra", "Egresos", "Nómina", "Inventarios", "Conciliación bancaria", "Impuestos"];
  const r = rng(7);
  const pendientes: Pendiente[] = [];
  SEDES_BASE.forEach((s) => modulos.forEach((m, j) => {
    const n = Math.floor(r() * 4);
    for (let k = 0; k < n; k++) pendientes.push({ id: `p-${s.id}-${j}-${k}`, sedeId: s.id, modulo: m,
      descripcion: `${m} · documento ${k + 1}`, valor: Math.round(r() * 8e6),
      estado: r() > 0.8 ? "error" : "por_aprobar" });
  }));
  return {
    sedes: SEDES_BASE,
    usuarios: [
      { id: "u1", nombre: "Cecilia (Dueña)", email: "duena@cecilia.test", rol: "dueno", sedes: ["*"], permisos: [], activo: true },
      { id: "u2", nombre: "Andrés (Contador)", email: "contador@cecilia.test", rol: "contador", sedes: ["*"], permisos: [], activo: true },
      { id: "u3", nombre: "Laura (Admin. Chapinero)", email: "laura@cecilia.test", rol: "colaborador", sedes: ["s1"], permisos: ["soportes", "inventarios"], activo: true },
    ],
    ventas: SEDES_BASE.flatMap(generarVentas),
    pendientes,
  };
}

export function leerDB(): DB {
  if (!fs.existsSync(FILE)) { guardarDB(seed()); }
  return JSON.parse(fs.readFileSync(FILE, "utf8"));
}
export function guardarDB(db: DB) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}
export function reiniciarDB() { guardarDB(seed()); }

export function sedesVisibles(u: Usuario, db: DB) {
  return u.sedes.includes("*") ? db.sedes : db.sedes.filter((s) => u.sedes.includes(s.id));
}
