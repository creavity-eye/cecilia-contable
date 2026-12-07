import Link from "next/link";
import type { Usuario } from "@/lib/db";
import { salir } from "@/lib/actions";
import { tiposPermitidos, nombreMes, TIPO, type Faltante } from "@/lib/cargas";

export default function Shell({ u, children, oscuro = false }: { u: Usuario; children: React.ReactNode; oscuro?: boolean }) {
  const etiqueta = { dueno: "Dueño", contador: "Contador", colaborador: "Colaborador" }[u.rol];
  return (
    <div className={`min-h-screen ${oscuro ? "bg-[#17130f] text-stone-100" : "bg-stone-100 text-stone-900"}`}>
      <header className="bg-[#0f0c09] text-stone-100 border-b border-[#c9a45c]/30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4">
          <span className="font-bold text-[#c9a45c]">Cecilia · Contabilidad</span>
          <nav className="flex gap-3 text-sm">
            <Link href="/">Panel</Link>
            {(u.rol !== "colaborador" || u.permisos.includes("soportes")) && <Link href="/modulos/facturas">Facturas</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("compras")) && <Link href="/modulos/egresos">Egresos</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("inventarios")) && <Link href="/modulos/inventarios">Inventarios</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("bancos")) && <Link href="/modulos/bancos">Bancos</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("impuestos")) && <Link href="/modulos/impuestos">Impuestos</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("nomina")) && <Link href="/modulos/nomina">Nómina</Link>}
            {tiposPermitidos(u).length > 0 && <Link href="/cargas">Cargar datos</Link>}
            {u.rol !== "colaborador" && <Link href="/integracion">World Office</Link>}
            {u.rol !== "colaborador" && <Link href="/modulos/migracion">Migración</Link>}
            {u.rol === "dueno" && <Link href="/usuarios">Usuarios</Link>}
            {u.rol === "dueno" && <Link href="/sedes/nueva">+ Sede</Link>}
            <Link href="/manual">Manual</Link>
          </nav>
          <span className="ml-auto text-sm">{u.nombre} · <b>{etiqueta}</b></span>
          <Link href="/cuenta" className="text-sm underline mr-3">Mi cuenta</Link>
          <form action={salir}><button className="text-sm underline">Salir</button></form>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}

// Etiqueta discreta para módulos cuyos datos son sintéticos (bancos, inventarios, nómina).
export function DatosEjemplo() {
  return <span className="align-middle ml-2 text-[11px] font-normal px-2 py-0.5 rounded-full bg-stone-200 text-stone-600">Datos de ejemplo</span>;
}

// Estado vacío de producción: qué archivo falta, de qué sede y de qué mes, con enlace directo a la carga.
export function FaltaCargar({ faltan }: { faltan: Faltante[] }) {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900 space-y-1">
      {faltan.map((f) => (
        <p key={f.tipo + f.sedeId}>Falta cargar <b>{TIPO[f.tipo].nombre}</b> de {f.sede} para {nombreMes(f.mes)} ·{" "}
          <Link className="underline" href={`/cargas?${new URLSearchParams({ tipo: f.tipo, sede: f.sedeId, mes: f.mes })}`}>cargar</Link></p>
      ))}
    </div>
  );
}
export function SinSedes({ u }: { u: Usuario }) {
  return <p className="text-sm bg-white rounded-xl shadow-sm p-4">Aún no hay sedes. {u.rol === "dueno" ? <Link className="underline" href="/sedes/nueva">Crear la primera sede</Link> : "La dueña debe crear la primera sede."}</p>;
}
