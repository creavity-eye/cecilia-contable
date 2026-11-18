import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB } from "@/lib/db";
import { leerUBL } from "@/lib/causacion";
import { enviarAWO, aprobarTodas } from "@/lib/actions-modulos";
import Shell from "../components/Shell";

export default async function Integracion() {
  const u = await usuarioActual();
  if (u.rol === "colaborador") redirect("/");
  const db = leerDB();
  const items = (db.xmlCargados ?? []).map((x) => ({ ...x, f: leerUBL(x.xml, x.sedeId), sede: db.sedes.find((s) => s.id === x.sedeId) }));
  const cnt = (p: (x: (typeof items)[number]) => boolean) => items.filter(p).length;
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">Cola de envío a World Office Cloud</h1>
      <p className="text-sm text-stone-500 mb-4">Solo se envía lo que el contador aprobó. Cada envío queda registrado; los errores se reintentan sin duplicar. Modo: <b>{process.env.WO_MODO ?? "simulado"}</b> (en producción se usa el token de Cecilia y la API REST de World Office).</p>
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[["Por aprobar", cnt((x) => !x.aprobado)], ["En cola", cnt((x) => !!x.aprobado && !x.envio)], ["Enviados", cnt((x) => !!x.envio?.ok)], ["Con error", cnt((x) => !!x.envio && !x.envio.ok)]].map(([k, v]) => (
          <div key={k} className="bg-white rounded-xl p-4 shadow-sm"><div className="text-xs text-stone-500">{k}</div><div className="text-2xl font-bold">{v}</div></div>))}
      </section>
      <div className="flex gap-3 mb-4">
        <form action={aprobarTodas}><button className="bg-white shadow-sm rounded-lg px-3 py-2 text-sm">Aprobar todas (demo)</button></form>
        <form action={enviarAWO}><button className="bg-emerald-700 text-white rounded-lg px-3 py-2 text-sm">Enviar / reintentar</button></form>
      </div>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-2">Documento</th><th>Proveedor</th><th>Sede</th><th>Estado</th><th>Respuesta World Office</th><th>Intentos</th></tr></thead>
          <tbody>{items.map((x, i) => {
            const estado = !x.aprobado ? "por aprobar" : !x.envio ? "en cola" : x.envio.ok ? "enviado" : "error";
            const color = { "por aprobar": "bg-stone-100", "en cola": "bg-sky-100 text-sky-800", enviado: "bg-emerald-100 text-emerald-800", error: "bg-red-100 text-red-700" }[estado];
            return (<tr key={i} className="border-t"><td className="p-2">{x.f.id}</td><td>{x.f.proveedor}</td><td>{x.sede?.nombre}</td>
              <td><span className={`text-xs px-2 py-0.5 rounded-full ${color}`}>{estado}</span></td>
              <td>{x.envio?.idWO ?? x.envio?.error ?? ""}</td><td>{x.envio?.intentos ?? 0}</td></tr>);
          })}</tbody></table>
      </div>
    </Shell>
  );
}
