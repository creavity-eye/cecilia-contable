import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { leerDB, type Usuario } from "./db";
import { verificar } from "./sesion";

export const COOKIE = "sesion";

// La cookie lleva el id firmado con HMAC y vencimiento de 12 h: no se puede fabricar ni editar.
// Un usuario suspendido o eliminado pierde el acceso en la siguiente petición.
export async function usuarioActual(): Promise<Usuario> {
  const id = verificar((await cookies()).get(COOKIE)?.value);
  const u = id ? leerDB().usuarios.find((x) => x.id === id && x.activo) : undefined;
  if (!u) redirect("/login");
  return u;
}
export async function exigirDueno() {
  const u = await usuarioActual();
  if (u.rol !== "dueno") redirect("/");
  return u;
}
