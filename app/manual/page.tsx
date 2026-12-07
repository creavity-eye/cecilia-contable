import { readFileSync } from "node:fs";
import path from "node:path";
import { usuarioActual } from "@/lib/auth";
import Shell from "../components/Shell";

// Renderiza docs/ONBOARDING.md: títulos, listas numeradas o con viñetas, párrafos y **negrita**.
function enLinea(t: string, k: string) {
  return t.split(/(\*\*[^*]+\*\*)/).map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <b key={k + i}>{p.slice(2, -2)}</b> : <span key={k + i}>{p}</span>);
}

export default async function Manual() {
  const u = await usuarioActual();
  const lineas = readFileSync(path.join(process.cwd(), "docs", "ONBOARDING.md"), "utf8").split(/\r?\n/);
  const bloques: React.ReactNode[] = [];
  let lista: { tipo: "ol" | "ul"; items: string[] } | null = null;
  const cerrar = () => {
    if (!lista) return;
    const k = "l" + bloques.length;
    const items = lista.items.map((it, i) => <li key={k + i}>{enLinea(it, k + i)}</li>);
    bloques.push(lista.tipo === "ol"
      ? <ol key={k} className="list-decimal pl-6 space-y-1 mb-3">{items}</ol>
      : <ul key={k} className="list-disc pl-6 space-y-1 mb-3">{items}</ul>);
    lista = null;
  };
  lineas.forEach((l, i) => {
    const num = l.match(/^\d+\.\s+(.*)/), vin = l.match(/^-\s+(.*)/);
    if (num || vin) {
      const tipo = num ? "ol" : "ul";
      if (!lista || lista.tipo !== tipo) { cerrar(); lista = { tipo, items: [] }; }
      lista.items.push((num ?? vin)![1]);
      return;
    }
    cerrar();
    if (l.startsWith("# ")) bloques.push(<h1 key={i} className="text-2xl font-bold mb-4">{l.slice(2)}</h1>);
    else if (l.startsWith("## ")) bloques.push(<h2 key={i} className="text-lg font-semibold mt-6 mb-2 text-[#8a6d2f]">{l.slice(3)}</h2>);
    else if (l.trim()) bloques.push(<p key={i} className="mb-2">{enLinea(l, "p" + i)}</p>);
  });
  cerrar();
  return (
    <Shell u={u}>
      <article className="bg-white rounded-xl shadow-sm p-6 max-w-3xl text-sm leading-relaxed">{bloques}</article>
    </Shell>
  );
}
