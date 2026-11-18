import Link from "next/link";
import type { Usuario } from "@/lib/db";
import { salir } from "@/lib/actions";

export default function Shell({ u, children }: { u: Usuario; children: React.ReactNode }) {
  const etiqueta = { dueno: "Dueño", contador: "Contador", colaborador: "Colaborador" }[u.rol];
  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="bg-emerald-900 text-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4">
          <span className="font-bold">Cecilia · Contabilidad</span>
          <nav className="flex gap-3 text-sm">
            <Link href="/">Panel</Link>
            <Link href="/modulos/facturas">Facturas</Link>
            {(u.rol !== "colaborador" || u.permisos.includes("compras")) && <Link href="/modulos/egresos">Egresos</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("inventarios")) && <Link href="/modulos/inventarios">Inventarios</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("bancos")) && <Link href="/modulos/bancos">Bancos</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("impuestos")) && <Link href="/modulos/impuestos">Impuestos</Link>}
            {(u.rol !== "colaborador" || u.permisos.includes("nomina")) && <Link href="/modulos/nomina">Nómina</Link>}
            {u.rol !== "colaborador" && <Link href="/integracion">World Office</Link>}
            {u.rol === "dueno" && <Link href="/usuarios">Usuarios</Link>}
            {u.rol === "dueno" && <Link href="/sedes/nueva">+ Sede</Link>}
          </nav>
          <span className="ml-auto text-sm">{u.nombre} · <b>{etiqueta}</b></span>
          <form action={salir}><button className="text-sm underline">Salir</button></form>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
