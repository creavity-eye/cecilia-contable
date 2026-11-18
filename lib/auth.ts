import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { leerDB, type Usuario } from "./db";

// Demo: sesión por cookie con el id del usuario. Producción: Supabase Auth.
export async function usuarioActual(): Promise<Usuario> {
  const id = (await cookies()).get("uid")?.value;
  const u = leerDB().usuarios.find((x) => x.id === id && x.activo);
  if (!u) redirect("/login");
  return u;
}
export async function exigirDueno() {
  const u = await usuarioActual();
  if (u.rol !== "dueno") redirect("/");
  return u;
}
