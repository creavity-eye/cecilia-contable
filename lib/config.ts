// Configuración por variables de entorno. Un solo lugar para saber en qué modo corre la plataforma.
// DEMO=1 → concurso: datos de prueba, entrada eligiendo usuario, envío a World Office simulado.
// Producción (sin DEMO): login con correo y contraseña, datos reales en DATA_DIR (volumen persistente).
// Producción se activa al definir SESSION_SECRET (y no poner DEMO=1). Sin secreto, nunca hay login real.
export const DEMO = process.env.DEMO === "1" || !process.env.SESSION_SECRET;
export const DATA_DIR = process.env.DATA_DIR || "";

export function faltantesProduccion(): string[] {
  const f: string[] = [];
  if (DEMO) return f;
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) f.push("SESSION_SECRET (mínimo 32 caracteres)");
  if (!DATA_DIR) f.push("DATA_DIR (carpeta del volumen persistente, p. ej. /data)");
  return f;
}

export function faltantesWO(): string[] {
  if ((process.env.WO_MODO ?? "simulado") !== "real") return [];
  return ["WO_TOKEN", "WO_EMPRESA_ID", "WO_FORMA_PAGO_ID"].filter((k) => !process.env[k]);
}
