import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { empleadosPrueba, liquidar, asientoNomina, PARAMS, type Empleado } from "@/lib/nomina";
import { empleadosSede, nombreMes, type Faltante } from "@/lib/cargas";
import { DEMO } from "@/lib/config";
import Shell, { DatosEjemplo, FaltaCargar, SinSedes } from "../../components/Shell";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");

export default async function Nomina() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("nomina")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  // Demo: empleados de prueba. Producción: la última carga de empleados de cada sede.
  const demo = DEMO ? empleadosPrueba(sedes.map((s) => s.id)) : [];
  const porSede = sedes.map((s): { s: typeof s; mes: string; emps: Empleado[]; faltan: Faltante[] } => {
    if (DEMO) return { s, mes: "2026-10", emps: demo.filter((e) => e.sedeId === s.id), faltan: [] };
    const r = empleadosSede(db, s);
    return r.ok ? { s, mes: r.mes, emps: r.empleados, faltan: [] } : { s, mes: r.mes, emps: [], faltan: r.faltan };
  });
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">3 · Liquidación y causación de nómina{DEMO ? " · octubre 2026" : ""} {DEMO && <DatosEjemplo />}</h1>
      <p className="text-sm text-stone-500 mb-2">Horas extra, recargos, prestaciones y seguridad social. Se causa en World Office como documento contable; la nómina electrónica a la DIAN sigue en World Office o en el proveedor actual.</p>
      <p className="text-xs text-amber-700 mb-4">Parámetros 2026 (fuentes en docs/FUENTES.md): SMMLV {$(PARAMS.smmlv)}, auxilio {$(PARAMS.auxilioTransporte)}, {PARAMS.horasMes} h/mes, recargo dominical {PARAMS.recargos.dominical * 100} %.</p>
      {sedes.length === 0 && <SinSedes u={u} />}
      {porSede.map(({ s, mes, emps, faltan }) => {
        if (faltan.length) return <section key={s.id} className="mb-8"><h2 className="font-semibold mb-2">{s.nombre}</h2><FaltaCargar faltan={faltan} /></section>;
        const liqs = emps.map((e) => liquidar(e));
        const asiento = asientoNomina(liqs, s.centroCosto);
        return (
          <section key={s.id} className="mb-8">
            <h2 className="font-semibold mb-2">{s.nombre}{DEMO ? "" : ` · ${nombreMes(mes)}`} · costo total empresa {$(asiento.costoEmpresa)}</h2>
            <div className="bg-white rounded-xl shadow-sm overflow-x-auto mb-3">
              <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-2">Empleado</th><th>Salario</th><th>Extras y recargos</th><th>Auxilio</th><th>Deducciones</th><th>Neto a pagar</th><th>Aportes empresa</th><th>Provisiones</th><th></th></tr></thead>
                <tbody>{liqs.map((l) => (
                  <tr key={l.e.id} className="border-t"><td className="p-2">{l.e.nombre} · {l.e.cargo}</td><td>{$(l.e.salario)}</td><td>{$(l.recargos)}</td><td>{$(l.auxilio)}</td><td>{$(l.deducciones)}</td>
                    <td className="font-medium">{$(l.neto)}</td><td>{$(l.aportes)}</td><td>{$(Object.values(l.prov).reduce((a, b) => a + b, 0))}</td>
                    <td className="text-amber-700">{l.avisos.join(" ")}</td></tr>))}</tbody></table>
            </div>
            <details className="bg-white rounded-xl shadow-sm p-3 text-sm"><summary className="cursor-pointer">Asiento de causación para World Office · {asiento.cuadra ? "✔ cuadra" : "✖ no cuadra"} · débitos {$(asiento.debitos)} = costo empresa {Math.abs(asiento.debitos - asiento.costoEmpresa) <= asiento.lineas.length ? "✔" : "✖"}</summary>
              <table className="w-full mt-2"><tbody>{asiento.lineas.map((a) => <tr key={a.cuenta} className="border-t"><td>{a.cuenta}</td><td>{a.nombre}</td><td>{a.debito ? $(a.debito) : ""}</td><td>{a.credito ? $(a.credito) : ""}</td><td>{a.centroCosto}</td></tr>)}
                <tr className="border-t font-semibold"><td></td><td>Totales</td><td>{$(asiento.debitos)}</td><td>{$(asiento.creditos)}</td><td></td></tr></tbody></table>
            </details>
          </section>
        );
      })}
    </Shell>
  );
}
