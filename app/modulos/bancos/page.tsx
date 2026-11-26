import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { conciliar, gastosBancariosMes } from "@/lib/conciliacion";
import { leerDB, sedesVisibles, type Sede as SedeT } from "@/lib/db";
import { bancosSede, nombreMes } from "@/lib/cargas";
import { DEMO } from "@/lib/config";
import Shell, { DatosEjemplo, FaltaCargar, SinSedes } from "../../components/Shell";

const $ = (n?: number) => n === undefined ? "" : "$" + n.toLocaleString("es-CO");
const COLOR = { conciliado: "bg-emerald-100 text-emerald-800", datafono: "bg-sky-100 text-sky-800", solo_banco: "bg-amber-100 text-amber-800", solo_libros: "bg-red-100 text-red-700" };
const TXT = { conciliado: "conciliado", datafono: "datáfono", solo_banco: "solo en banco", solo_libros: "solo en libros" };

export default async function Bancos() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("bancos")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  return (
    <Shell u={u}>
      {sedes.length === 0 && <SinSedes u={u} />}
      {sedes.map((s) => <Sede key={s.id} s={s} r={bancosSede(db, s)} />)}
    </Shell>
  );
}

function Sede({ s, r }: { s: SedeT; r: ReturnType<typeof bancosSede> }) {
  const titulo = `6 · Conciliación bancaria · ${s.nombre} · ${s.banco} · ${nombreMes(r.mes)}`;
  if (!r.ok) return <div className="mb-10"><h1 className="text-2xl font-bold mb-3">{titulo}</h1><FaltaCargar faltan={r.faltan} /></div>;
  const cruces = conciliar(r.banco, r.libro, r.ventasDatafono);
  const n = (e: string) => cruces.filter((c) => c.estado === e).length;
  return (
    <div className="mb-10">
      <h1 className="text-2xl font-bold">{titulo} {DEMO && <DatosEjemplo />}</h1>
      <p className="text-sm text-stone-500 mb-4">Cruza el extracto con los egresos, separa los abonos de datáfono (comisión y retenciones), identifica créditos bancarios y tarjetas de crédito, y propone causar los gastos bancarios.</p>
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {(["conciliado", "datafono", "solo_banco", "solo_libros"] as const).map((e) => (
          <div key={e} className="bg-white rounded-xl p-4 shadow-sm"><div className="text-xs text-stone-500">{TXT[e]}</div><div className="text-2xl font-bold">{n(e)}</div></div>
        ))}
      </section>
      <p className="mb-4 text-sm bg-white rounded-xl p-3 shadow-sm">Gastos bancarios del mes a causar (GMF, comisiones, intereses): <b>{$(gastosBancariosMes(cruces))}</b> · cuenta 5305 · saldo final del extracto <b>{$(r.saldoFinal)}</b> · también se identifican créditos bancarios y pagos de tarjeta de crédito.</p>
      <section className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-3">Estado</th><th>Extracto</th><th>Valor banco</th><th>Libros</th><th>Valor libros</th><th>Qué hacer</th></tr></thead>
          <tbody>{cruces.map((c, i) => (
            <tr key={i} className="border-t">
              <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${COLOR[c.estado]}`}>{TXT[c.estado]}</span></td>
              <td>{c.banco ? `${c.banco.fecha} · ${c.banco.descripcion}` : ""}</td><td>{$(c.banco?.valor)}</td>
              <td>{c.libro ? `${c.libro.fecha} · ${c.libro.documento}` : ""}</td><td>{$(c.libro?.valor)}</td>
              <td>{c.nota}</td>
            </tr>))}</tbody></table>
      </section>
    </div>
  );
}
