import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { empleadosPrueba, liquidar, asientoNomina, PARAMS } from "@/lib/nomina";
import Shell, { DatosEjemplo } from "../../components/Shell";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");

export default async function Nomina() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("nomina")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const emps = empleadosPrueba(sedes.map((s) => s.id));
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">3 · Liquidación y causación de nómina · octubre <DatosEjemplo /></h1>
      <p className="text-sm text-stone-500 mb-2">Horas extra, recargos, prestaciones y seguridad social. Se causa en World Office como documento contable; la nómina electrónica a la DIAN sigue en World Office o en el proveedor actual.</p>
      <p className="text-xs text-amber-700 mb-4">Parámetros 2026 (fuentes en docs/FUENTES.md): SMMLV {$(PARAMS.smmlv)}, auxilio {$(PARAMS.auxilioTransporte)}, {PARAMS.horasMes} h/mes, recargo dominical {PARAMS.recargos.dominical * 100} %.</p>
      {sedes.map((s) => {
        const liqs = emps.filter((e) => e.sedeId === s.id).map((e) => liquidar(e));
        const asiento = asientoNomina(liqs, s.centroCosto);
        return (
          <section key={s.id} className="mb-8">
            <h2 className="font-semibold mb-2">{s.nombre} · costo total empresa {$(asiento.costoEmpresa)}</h2>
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
