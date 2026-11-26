"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { leerDB, guardarDB, generarVentas, sedesVisibles, type Permiso, type Rol } from "./db";
import { exigirDueno, usuarioActual } from "./auth";

export async function entrar(fd: FormData) {
  (await cookies()).set("uid", String(fd.get("uid")));
  redirect("/");
}
export async function salir() {
  (await cookies()).delete("uid");
  redirect("/login");
}

export async function crearUsuario(fd: FormData) {
  await exigirDueno();
  const db = leerDB();
  const rol = fd.get("rol") as Rol;
  const sedes = fd.getAll("sedes").map(String);
  db.usuarios.push({
    id: "u" + Date.now(), nombre: String(fd.get("nombre")), email: String(fd.get("email")), rol,
    sedes: rol === "colaborador" ? sedes : ["*"],
    permisos: rol === "colaborador" ? (fd.getAll("permisos").map(String) as Permiso[]) : [],
    activo: true,
  });
  guardarDB(db); revalidatePath("/usuarios");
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
  u.rol = (fd.get("rol") as Rol) || u.rol;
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
  db.ventas.push(...generarVentas(sede, n));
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
