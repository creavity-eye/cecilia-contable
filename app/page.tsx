import { usuarioActual } from "@/lib/auth";
import { leerDB, sedesVisibles } from "@/lib/db";
import { aprobar } from "@/lib/actions";
import { indicadoresSede, consolidar, type IndicadoresSede } from "@/lib/panel";
import { mesActual, nombreMes, TIPO } from "@/lib/cargas";
import Link from "next/link";
import Shell, { SinSedes } from "./components/Shell";

const M = (n: number) => "$" + (n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " M";
const P = (n: number) => (n * 100).toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
const ORO = "#c9a45c", TEAL = "#3fa7a0", ROJO = "#d4644a", AMBAR = "#e0a83a", VERDE = "#5fae6e";
const COLOR_SEM = { rojo: ROJO, ambar: AMBAR, verde: VERDE };
const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const card = "bg-[#211b15] border border-[#3a3026] rounded-2xl";

function Kpi({ k, v, sub, color = ORO }: { k: string; v: string; sub?: string; color?: string }) {
  return (
    <div className={`${card} p-4`}>
      <div className="text-xs uppercase tracking-wider text-stone-400">{k}</div>
      <div className="text-2xl md:text-3xl font-semibold mt-1 tabular-nums" style={{ color }}>{v}</div>
      {sub && <div className="text-xs text-stone-400 mt-1">{sub}</div>}
    </div>
  );
}

// Barra apilada: a dónde se va cada peso vendido (costo, nómina, gastos, margen).
function Composicion({ f }: { f: IndicadoresSede }) {
  const v = f.v.ventas || 1;
  const partes = [
    ["Costo alimentos", f.v.costoAlimento, ORO], ["Nómina", f.v.nomina, TEAL],
    ["Gastos", f.v.gastos, "#8a7a66"], ["Margen", Math.max(0, f.margen), VERDE],
  ] as const;
  return (
    <div>
      <div className="flex h-4 rounded-full overflow-hidden">
        {partes.map(([k, x, c]) => <div key={k} title={`${k} ${P(x / v)}`} style={{ width: `${(x / v) * 100}%`, background: c }} />)}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-300 mt-2">
        {partes.map(([k, x, c]) => <span key={k}><i className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: c }} />{k} {P(x / v)}</span>)}
      </div>
    </div>
  );
}

// Tendencia de ventas (barra dorada) y margen (barra verde) de los últimos meses. SVG puro.
function Tendencia({ f }: { f: IndicadoresSede }) {
  const h = f.hist; const max = Math.max(...h.map((x) => x.ventas), 1);
  const W = 180, H = 70, bw = 34, gap = (W - bw * h.length) / (h.length + 1);
  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} className="w-full h-24" role="img" aria-label="Ventas y margen por mes">
      {h.map((x, i) => {
        const bx = gap + i * (bw + gap); const vh = (x.ventas / max) * H;
        const m = x.ventas - x.costoAlimento - x.nomina - x.gastos; const mh = Math.max(0, (m / max) * H);
        return (
          <g key={x.mes}>
            <rect x={bx} y={H - vh} width={bw} height={vh} rx={3} fill={ORO} opacity={0.35} />
            <rect x={bx + 8} y={H - mh} width={bw - 16} height={mh} rx={2} fill={VERDE} />
            <text x={bx + bw / 2} y={H + 12} textAnchor="middle" fontSize="9" fill="#a8a29e">{MES_CORTO[Number(x.mes.slice(5, 7)) - 1] ?? x.mes}</text>
          </g>
        );
      })}
    </svg>
  );
}

function FoodCost({ filas }: { filas: IndicadoresSede[] }) {
  const meta = 0.35, tope = 0.45;
  return (
    <div className="space-y-3">
      {filas.map((f) => (
        <div key={f.s.id}>
          <div className="flex justify-between text-sm"><span>{f.s.nombre}</span><span className="tabular-nums" style={{ color: f.foodCost > meta ? ROJO : ORO }}>{P(f.foodCost)}</span></div>
          <div className="relative h-2.5 bg-[#2d251d] rounded-full mt-1">
            <div className="h-full rounded-full" style={{ width: `${Math.min(1, f.foodCost / tope) * 100}%`, background: f.foodCost > meta ? ROJO : ORO }} />
            <div className="absolute top-[-3px] h-4 w-0.5 bg-stone-300" style={{ left: `${(meta / tope) * 100}%` }} title="Meta 35 %" />
          </div>
        </div>
      ))}
      <p className="text-xs text-stone-400">Línea vertical: meta de gestión 35 % (editable).</p>
    </div>
  );
}

export default async function Panel() {
  const u = await usuarioActual();
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const mes = mesActual(db);
  const filas = sedes.map((s) => indicadoresSede(db, s, mes));
  const t = consolidar(filas);
  const verValores = u.rol !== "colaborador";
  const ids = new Set(sedes.map((s) => s.id));
  const bandeja = db.pendientes.filter((p) => ids.has(p.sedeId) && p.estado !== "aprobado");
  const totalWO = t.wo.pendiente + t.wo.enviado + t.wo.error || 1;

  return (
    <Shell u={u} oscuro>
      <div className="flex flex-wrap items-end gap-3 mb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#c9a45c]">Restaurantes Cecilia</p>
          <h1 className="text-3xl font-semibold">Panel de control · {nombreMes(mes)}</h1>
        </div>
        <p className="ml-auto text-sm text-stone-400">{sedes.length} sede(s) · {verValores ? "consolidado y por sede" : "vista operativa (sin valores)"}</p>
      </div>

      {verValores ? (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            <Kpi k="Ventas" v={M(t.ventas)} sub="consolidado del mes" />
            <Kpi k="Costo de alimentos" v={P(t.foodCost)} sub={`costo de ventas ${M(t.costo)}`} color={t.foodCost > 0.35 ? ROJO : ORO} />
            <Kpi k="Margen operativo" v={M(t.margen)} sub={t.ventas ? P(t.margen / t.ventas) + " de las ventas" : ""} color={t.margen >= 0 ? VERDE : ROJO} />
            <Kpi k="Saldo en bancos" v={M(t.saldoBanco)} sub={`${t.sinConciliar} partidas sin conciliar · ${M(t.valorSinConciliar)}`} color={TEAL} />
          </section>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <Kpi k="Nómina" v={M(t.nomina)} sub={t.ventas ? P(t.nomina / t.ventas) + " de las ventas" : ""} color={TEAL} />
            <Kpi k="Gastos operativos" v={M(t.gastos)} sub={t.ventas ? P(t.gastos / t.ventas) + " de las ventas" : ""} color="#d6cbb8" />
            <Kpi k="Impuestos por pagar" v={M(t.impuestos)} sub={`INC ${M(t.inc)} · ICA neto ${M(t.ica)} · Retefuente ${M(t.rete)}`} />
            <Kpi k="Facturas por aprobar" v={String(t.porAprobar)} sub={M(t.valorPorAprobar)} color={t.porAprobar ? AMBAR : VERDE} />
          </section>
        </>
      ) : (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <Kpi k="Pendientes de mi sede" v={String(t.pendientes)} />
          <Kpi k="Facturas por aprobar" v={String(t.porAprobar)} color={AMBAR} />
          <Kpi k="Ajustes de inventario" v={String(t.ajustes)} color={t.ajustes ? AMBAR : VERDE} />
          <Kpi k="Compras sugeridas" v={String(t.compras)} color={TEAL} />
        </section>
      )}

      {sedes.length === 0 && <div className="text-stone-900 mb-6"><SinSedes u={u} /></div>}
      <section className="grid lg:grid-cols-3 gap-4 mb-6">
        {filas.map((f) => (
          <article key={f.s.id} className={`${card} p-5`}>
            <header className="flex items-center gap-3 mb-3">
              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: COLOR_SEM[f.semaforo], boxShadow: `0 0 10px ${COLOR_SEM[f.semaforo]}` }} />
              <div>
                <h2 className="text-lg font-semibold leading-tight">{f.s.nombre}</h2>
                <p className="text-xs text-stone-400">{f.s.municipio} · {f.s.centroCosto} · {f.s.banco}</p>
              </div>
            </header>
            {verValores && (
              <>
                <div className="grid grid-cols-3 gap-2 text-sm mb-4">
                  <div><div className="text-xs text-stone-400">Ventas</div><div className="font-semibold tabular-nums">{M(f.v.ventas)}</div></div>
                  <div><div className="text-xs text-stone-400">Margen</div><div className="font-semibold tabular-nums" style={{ color: f.margen >= 0 ? VERDE : ROJO }}>{M(f.margen)}</div></div>
                  <div><div className="text-xs text-stone-400">Costo de alimentos</div><div className="font-semibold tabular-nums" style={{ color: f.foodCost > 0.35 ? ROJO : ORO }}>{P(f.foodCost)}</div></div>
                </div>
                <Composicion f={f} />
                <Tendencia f={f} />
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm border-t border-[#3a3026] pt-3">
                  <dt className="text-stone-400">INC 8 %</dt><dd className="text-right tabular-nums">{M(f.imp.inc)}</dd>
                  <dt className="text-stone-400">ICA + avisos neto</dt><dd className="text-right tabular-nums">{M(f.imp.icaNeto)}</dd>
                  <dt className="text-stone-400">Retefuente practicada</dt><dd className="text-right tabular-nums">{M(f.imp.retePracticada)}</dd>
                  <dt className="text-stone-400">Saldo {f.s.banco}</dt><dd className="text-right tabular-nums" style={{ color: TEAL }}>{M(f.saldoBanco)}</dd>
                  <dt className="text-stone-400">Sin conciliar</dt><dd className="text-right tabular-nums">{f.sinConciliar} · {M(f.valorSinConciliar)}</dd>
                  <dt className="text-stone-400">Facturas por aprobar</dt><dd className="text-right tabular-nums">{f.porAprobar} · {M(f.valorPorAprobar)}</dd>
                </dl>
              </>
            )}
            <div className="flex flex-wrap gap-2 text-xs mt-3">
              <span className="px-2 py-0.5 rounded-full bg-[#2d251d]">WO pendiente {f.wo.pendiente}</span>
              <span className="px-2 py-0.5 rounded-full" style={{ background: "#1f3b37", color: "#8fd4cc" }}>enviado {f.wo.enviado}</span>
              <span className="px-2 py-0.5 rounded-full" style={{ background: f.wo.error ? "#4a2219" : "#2d251d", color: f.wo.error ? "#f0a38f" : undefined }}>error {f.wo.error}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#2d251d]">ajustes inv. {f.ajustes}</span>
            </div>
            {f.compras.length > 0 && (
              <p className="text-xs text-stone-300 mt-3"><span className="text-[#c9a45c]">Comprar (7 días):</span> {f.compras.map((c) => `${c.insumo.replace(/ \(.*\)/, "")} ${Math.ceil(c.comprar).toLocaleString("es-CO")}`).join(" · ")}</p>
            )}
            {f.faltan.length > 0 && (
              <p className="text-xs text-stone-300 mt-3"><span style={{ color: AMBAR }}>Falta cargar:</span> {f.faltan.map((x) => `${TIPO[x.tipo].nombre} (${nombreMes(x.mes)})`).join(" · ")} · <Link href="/cargas" className="underline">Cargar datos</Link></p>
            )}
            <p className="text-xs mt-3" style={{ color: COLOR_SEM[f.semaforo] }}>{f.motivos.length ? f.motivos.join(" · ") : "Todo en orden"}</p>
          </article>
        ))}
      </section>

      {verValores && (
        <section className="grid lg:grid-cols-2 gap-4 mb-6">
          <div className={`${card} p-5`}>
            <h2 className="font-semibold mb-3">Costo de alimentos por sede</h2>
            <FoodCost filas={filas} />
          </div>
          <div className={`${card} p-5`}>
            <h2 className="font-semibold mb-3">Envíos a World Office Cloud</h2>
            <div className="flex h-5 rounded-full overflow-hidden mb-3 bg-[#2d251d]">
              <div style={{ width: `${(t.wo.enviado / totalWO) * 100}%`, background: TEAL }} />
              <div style={{ width: `${(t.wo.pendiente / totalWO) * 100}%`, background: ORO }} />
              <div style={{ width: `${(t.wo.error / totalWO) * 100}%`, background: ROJO }} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {([["Enviados", t.wo.enviado, TEAL], ["Pendientes", t.wo.pendiente, ORO], ["Con error", t.wo.error, ROJO]] as const).map(([k, v, c]) => (
                <div key={k}><div className="text-3xl font-semibold" style={{ color: c }}>{v}</div><div className="text-xs text-stone-400">{k}</div></div>
              ))}
            </div>
            <p className="text-xs text-stone-400 mt-3">{t.porAprobar} factura(s) esperan aprobación del contador antes de entrar a la cola.</p>
          </div>
        </section>
      )}

      <h2 className="text-lg font-semibold mb-2">Bandeja de aprobación</h2>
      <section className={`${card} divide-y divide-[#3a3026]`}>
        {bandeja.slice(0, 10).map((p) => (
          <div key={p.id} className="p-3 flex items-center gap-3 text-sm">
            <span className="text-xs px-2 py-0.5 rounded-full" style={p.estado === "error" ? { background: "#4a2219", color: "#f0a38f" } : { background: "#3a2f1a", color: "#e8c98a" }}>{p.estado === "error" ? "error" : "por aprobar"}</span>
            <span className="flex-1">{p.descripcion} · <span className="text-stone-400">{db.sedes.find((s) => s.id === p.sedeId)?.nombre}</span></span>
            {verValores && <span className="tabular-nums">{M(p.valor)}</span>}
            {verValores && <form action={aprobar}><input type="hidden" name="id" value={p.id} /><button className="font-medium" style={{ color: TEAL }}>Aprobar</button></form>}
          </div>
        ))}
        {bandeja.length === 0 && <p className="p-3 text-sm text-stone-400">Sin pendientes.</p>}
        {bandeja.length > 10 && <p className="p-3 text-xs text-stone-400">y {bandeja.length - 10} más…</p>}
      </section>
    </Shell>
  );
}
