"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { leerDB, guardarDB, generarVentas, sedesVisibles, reiniciarDB, type Permiso, type Rol } from "./db";
import { exigirDueno, usuarioActual, COOKIE } from "./auth";
import { firmar, claveValida, hashClave, bloqueado, registrarFallo, limpiarFallos } from "./sesion";
import { DEMO } from "./config";

async function abrirSesion(uid: string) {
  (await cookies()).set(COOKIE, firmar(uid), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 12 * 3600 });
}
// Demo: se elige el usuario. Producción: correo + contraseña, con freno a fuerza bruta.
export async function entrar(fd: FormData) {
  const db = leerDB();
  if (DEMO) {
    const u = db.usuarios.find((x) => x.id === String(fd.get("uid")) && x.activo);
    if (!u) redirect("/login");
    await abrirSesion(u.id); redirect("/");
  }
  const email = String(fd.get("email") || "").toLowerCase().trim();
  if (bloqueado(email)) redirect("/login?error=bloqueado");
  const u = db.usuarios.find((x) => x.email.toLowerCase() === email && x.activo);
  if (!u || !claveValida(String(fd.get("clave") || ""), u.clave)) { registrarFallo(email); redirect("/login?error=datos"); }
  limpiarFallos(email); await abrirSesion(u.id); redirect("/");
}
export async function salir() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
export async function cambiarClave(fd: FormData) {
  const yo = await usuarioActual();
  const actual = String(fd.get("actual") || ""), nueva = String(fd.get("nueva") || "");
  if (nueva.length < 10) redirect("/cuenta?error=corta");
  const db = leerDB(); const u = db.usuarios.find((x) => x.id === yo.id)!;
  if (!claveValida(actual, u.clave)) redirect("/cuenta?error=actual");
  u.clave = hashClave(nueva); guardarDB(db); redirect("/cuenta?ok=1");
}
const rolValido = (r: FormDataEntryValue | null): Rol => (r === "contador" ? "contador" : "colaborador");

export async function crearUsuario(fd: FormData) {
  await exigirDueno();
  const db = leerDB();
  const rol = rolValido(fd.get("rol"));
  const email = String(fd.get("email") || "").toLowerCase().trim();
  if (db.usuarios.some((x) => x.email.toLowerCase() === email)) redirect("/usuarios?error=correo");
  const clave = String(fd.get("clave") || "");
  if (!DEMO && clave.length < 10) redirect("/usuarios?error=clave");
  db.usuarios.push({
    id: "u" + Date.now(), nombre: String(fd.get("nombre")).trim(), email, rol,
    sedes: rol === "colaborador" ? fd.getAll("sedes").map(String) : ["*"],
    permisos: rol === "colaborador" ? (fd.getAll("permisos").map(String) as Permiso[]) : [],
    activo: true, clave: clave ? hashClave(clave) : undefined,
  });
  guardarDB(db); revalidatePath("/usuarios"); redirect("/usuarios?ok=1");
}
export async function alternarUsuario(fd: FormData) {
  const yo = await exigirDueno();
  const db = leerDB(); const id = String(fd.get("id"));
  if (id === yo.id) return;
  const u = db.usuarios.find((x) => x.id === id); if (u) u.activo = !u.activo;
  guardarDB(db); revalidatePath("/usuarios");
}
export async function editarUsuario(fd: FormData) {
  const yo = await exigirDueno();
  const db = leerDB(); const id = String(fd.get("id"));
  const u = db.usuarios.find((x) => x.id === id); if (!u || id === yo.id) return;
  u.nombre = String(fd.get("nombre") || u.nombre);
  u.rol = rolValido(fd.get("rol"));
  const clave = String(fd.get("clave") || "");
  if (clave) { if (clave.length < 10) redirect("/usuarios?error=clave"); u.clave = hashClave(clave); }
  u.sedes = u.rol === "colaborador" ? fd.getAll("sedes").map(String) : ["*"];
  u.permisos = u.rol === "colaborador" ? (fd.getAll("permisos").map(String) as Permiso[]) : [];
  guardarDB(db); revalidatePath("/usuarios");
}
export async function eliminarUsuario(fd: FormData) {
  const yo = await exigirDueno();
  const db = leerDB(); const id = String(fd.get("id"));
  if (id === yo.id) return;
  db.usuarios = db.usuarios.filter((x) => x.id !== id);
  guardarDB(db); revalidatePath("/usuarios");
}

export async function crearSede(fd: FormData) {
  await exigirDueno();
  const db = leerDB();
  const n = db.sedes.length + 1;
  const sede = { id: "s" + Date.now(), nombre: String(fd.get("nombre")), municipio: String(fd.get("municipio")),
    centroCosto: `CC-${100 + n}`, banco: String(fd.get("banco")), tarifaIcaPorMil: Number(fd.get("ica") || 0),
    cobraAvisos: fd.get("cobraAvisos") === "on" };
  db.sedes.push(sede);
  if (DEMO) db.ventas.push(...generarVentas(sede, n)); // en producción las ventas llegan del punto de venta
  guardarDB(db); revalidatePath("/"); redirect("/");
}

export async function aprobar(fd: FormData) {
  const u = await usuarioActual();
  if (u.rol === "colaborador") return;
  const db = leerDB(); const p = db.pendientes.find((x) => x.id === fd.get("id"));
  if (!p || !sedesVisibles(u, db).some((s) => s.id === p.sedeId)) return;
  p.estado = "aprobado";
  guardarDB(db); revalidatePath("/");
}

// Solo demo: deja los datos de prueba como al inicio (para grabar el video limpio). En producción no existe.
export async function reiniciarDemo() {
  await exigirDueno(); if (!DEMO) return;
  reiniciarDB(); revalidatePath("/"); redirect("/");
}
