// Sesión firmada (HMAC-SHA256) y contraseñas con scrypt. Solo node:crypto, sin dependencias.
import crypto from "node:crypto";

const SECRETO = () => process.env.SESSION_SECRET || "solo-demo-no-usar-en-produccion";
const HORAS = 12;

export function firmar(uid: string) {
  const exp = Date.now() + HORAS * 3600_000;
  const base = `${uid}.${exp}`;
  return `${base}.${crypto.createHmac("sha256", SECRETO()).update(base).digest("base64url")}`;
}
export function verificar(token?: string): string | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [uid, exp, firma] = partes;
  const esperada = crypto.createHmac("sha256", SECRETO()).update(`${uid}.${exp}`).digest("base64url");
  const a = Buffer.from(firma), b = Buffer.from(esperada);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (Number(exp) < Date.now()) return null;
  return uid;
}

export function hashClave(clave: string) {
  const sal = crypto.randomBytes(16).toString("hex");
  return `${sal}:${crypto.scryptSync(clave, sal, 64).toString("hex")}`;
}
export function claveValida(clave: string, guardado?: string) {
  if (!guardado) return false;
  const [sal, h] = guardado.split(":");
  const x = crypto.scryptSync(clave, sal, 64), y = Buffer.from(h, "hex");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Freno a fuerza bruta: 5 intentos fallidos por correo cada 15 minutos (en memoria, basta para una instancia).
const fallos = new Map<string, number[]>();
export function bloqueado(email: string) {
  const ahora = Date.now(); const l = (fallos.get(email) ?? []).filter((t) => ahora - t < 15 * 60_000);
  fallos.set(email, l); return l.length >= 5;
}
export function registrarFallo(email: string) { fallos.set(email, [...(fallos.get(email) ?? []), Date.now()]); }
export function limpiarFallos(email: string) { fallos.delete(email); }
