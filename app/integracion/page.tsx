import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB } from "@/lib/db";
import { leerUBL } from "@/lib/causacion";
import { enviarAWO, aprobarTodas, probarConexionWO } from "@/lib/actions-modulos";
import { DEMO, faltantesWO } from "@/lib/config";
import Shell from "../components/Shell";

export default async function Integracion({ searchParams }: { searchParams: Promise<{ prueba?: string }> }) {
  const { prueba } = await searchParams;
  const falta = faltantesWO();
  const u = await usuarioActual();
  if (u.rol === "colaborador") redirect("/");
  const db = leerDB();
  const items = (db.xmlCargados ?? []).map((x) => ({ ...x, f: leerUBL(x.xml, x.sedeId), sede: db.sedes.find((s) => s.id === x.sedeId) }));
  const cnt = (p: (x: (typeof items)[number]) => boolean) => items.filter(p).length;
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">Cola de envío a World Office Cloud</h1>
      <p className="text-sm text-stone-500 mb-2">Solo se envía lo que el contador aprobó. Cada envío queda registrado; antes de reintentar se busca el documento en World Office para no duplicarlo. Modo: <b>{process.env.WO_MODO ?? "simulado"}</b>.</p>
      <details className="text-sm bg-white rounded-xl shadow-sm p-3 mb-4"><summary className="cursor-pointer font-medium">Cómo se conecta con World Office Cloud (API verificada)</summary>
        <ol className="list-decimal ml-5 mt-2 space-y-1 text-stone-600">
          <li>Cecilia genera el token en World Office → Configuración → API (plan Enterprise). Va en el encabezado <code>Authorization: WO &lt;token&gt;</code> a <code>api.worldoffice.cloud/api/v1</code>.</li>
          <li>La plataforma traduce NIT, cuenta PUC y centro de costo a los ids de World Office (terceros/identificacion, cuentasContables/consultaCodigo, centrosDeCosto/listarCentroCosto). Si el proveedor no existe en World Office, el documento queda en error visible y el contador lo crea (terceros/crearTercero) antes de reintentar.</li>
          <li>Envía el asiento a <code>contabilidad/crearDocContable</code> y lo contabiliza con <code>contabilidad/contabilizaciones</code>.</li>
          <li>World Office no tiene ambiente de pruebas: en el concurso el envío es simulado, pero el cuerpo enviado es el mismo que en producción.</li>
          <li>No se duplica lo que World Office ya hace: la recepción de facturas DIAN, el acuse de eventos y la nómina electrónica se quedan allá.</li>
        </ol></details>
      {falta.length > 0 && <p className="text-sm bg-red-50 text-red-700 rounded-lg p-3 mb-3">Modo real sin configurar: falta {falta.join(", ")}. No se envía nada hasta completarlo.</p>}
      {prueba && <p className="text-sm bg-sky-50 text-sky-900 rounded-lg p-3 mb-3">{prueba}</p>}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[["Por aprobar", cnt((x) => !x.aprobado)], ["En cola", cnt((x) => !!x.aprobado && !x.envio)], ["Enviados", cnt((x) => !!x.envio?.ok)], ["Con error", cnt((x) => !!x.envio && !x.envio.ok)]].map(([k, v]) => (
          <div key={k} className="bg-white rounded-xl p-4 shadow-sm"><div className="text-xs text-stone-500">{k}</div><div className="text-2xl font-bold">{v}</div></div>))}
      </section>
      <div className="flex gap-3 mb-4">
        {DEMO && <form action={aprobarTodas}><button className="bg-white shadow-sm rounded-lg px-3 py-2 text-sm">Aprobar todas (demo)</button></form>}
        <form action={probarConexionWO}><button className="bg-white shadow-sm rounded-lg px-3 py-2 text-sm">Probar conexión (solo lectura)</button></form>
        <form action={enviarAWO}><button className="bg-emerald-700 text-white rounded-lg px-3 py-2 text-sm">Enviar / reintentar</button></form>
      </div>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-2">Documento</th><th>Proveedor</th><th>Sede</th><th>Estado</th><th>Respuesta World Office</th><th>Intentos</th></tr></thead>
          <tbody>{items.map((x, i) => {
            const estado = !x.aprobado ? "por aprobar" : !x.envio ? "en cola" : x.envio.ok ? "enviado" : "error";
            const color = { "por aprobar": "bg-stone-100", "en cola": "bg-sky-100 text-sky-800", enviado: "bg-emerald-100 text-emerald-800", error: "bg-red-100 text-red-700" }[estado];
            return (<tr key={i} className="border-t"><td className="p-2">{x.f.id}</td><td>{x.f.proveedor}</td><td>{x.sede?.nombre}</td>
              <td><span className={`text-xs px-2 py-0.5 rounded-full ${color}`}>{estado}</span></td>
              <td>{x.enviando ? "enviando…" : x.envio?.idWO ?? x.envio?.error ?? ""}</td><td>{x.envio?.intentos ?? 0}</td></tr>);
          })}</tbody></table>
      </div>
    </Shell>
  );
}
