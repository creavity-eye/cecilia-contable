import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { aplicarPagos, egresosPrueba } from "@/lib/modulos";
import { leerDB, sedesVisibles } from "@/lib/db";
import { egresosSede, nombreMes } from "@/lib/cargas";
import { DEMO } from "@/lib/config";
import Shell, { DatosEjemplo, FaltaCargar, SinSedes } from "../../components/Shell";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");

export default async function Egresos() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("compras")) redirect("/");
  const intro = <p className="text-sm text-stone-500 mb-4">Cada pago se cruza contra las facturas que paga. Los anticipos quedan en 133005 y se cruzan solos cuando llega la factura.</p>;
  if (DEMO) {
    const { facturas, pagos } = egresosPrueba();
    return <Shell u={u}><h1 className="text-2xl font-bold">2 · Causación de egresos · Chapinero <DatosEjemplo /></h1>{intro}<Pagos res={aplicarPagos(facturas, pagos)} /></Shell>;
  }
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">2 · Causación de egresos</h1>{intro}
      {sedes.length === 0 && <SinSedes u={u} />}
      {sedes.map((s) => {
        const r = egresosSede(db, s);
        return (
          <section key={s.id} className="mb-8">
            <h2 className="font-semibold mb-2">{s.nombre} · {nombreMes(r.mes)}</h2>
            {r.ok ? <>
              {r.facturas.length === 0 && <p className="text-sm text-amber-700 mb-2">⚠ La sede no tiene facturas de compra cargadas: los pagos no tienen contra qué cruzarse.</p>}
              <Pagos res={aplicarPagos(r.facturas, r.pagos)} />
            </> : <FaltaCargar faltan={r.faltan} />}
          </section>
        );
      })}
    </Shell>
  );
}

function Pagos({ res }: { res: ReturnType<typeof aplicarPagos> }) {
  return (
    <div className="space-y-3">
      {res.map((r) => (
        <div key={r.pago.id} className="bg-white rounded-xl shadow-sm p-3 text-sm">
          <div className="flex flex-wrap gap-3 items-center">
            <b>{r.pago.id}</b><span>{r.pago.proveedor}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${r.pago.tipo === "anticipo" ? "bg-sky-100 text-sky-800" : "bg-stone-100"}`}>{r.pago.tipo}</span>
            <span className="ml-auto font-medium">{$(r.pago.valor)}</span>
          </div>
          {r.detalle.map((d) => <p key={d.factura} className="mt-1">→ {d.factura}: aplicado {$(d.aplicado)} · {d.saldoQueda > 0 ? <span className="text-amber-700">queda debiendo {$(d.saldoQueda)}</span> : <span className="text-emerald-700">pagada</span>}</p>)}
          {r.avisos.map((a) => <p key={a} className="text-amber-700 mt-1">⚠ {a}</p>)}
        </div>
      ))}
    </div>
  );
}
