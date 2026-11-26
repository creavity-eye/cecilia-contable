import { usuarioActual } from "@/lib/auth";
import { cambiarClave } from "@/lib/actions";
import { DEMO } from "@/lib/config";
import Shell from "../components/Shell";

const MSG: Record<string, string> = { corta: "La nueva contraseña debe tener al menos 10 caracteres.", actual: "La contraseña actual no es correcta." };

export default async function Cuenta({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const u = await usuarioActual();
  const { error, ok } = await searchParams;
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold mb-4">Mi cuenta</h1>
      <p className="text-sm text-stone-500 mb-4">{u.nombre} · {u.email}</p>
      {DEMO ? <p className="text-sm">En la demo no se usan contraseñas.</p> : (
        <form action={cambiarClave} className="bg-white rounded-xl shadow-sm p-4 space-y-3 max-w-md">
          {error && <p className="text-sm text-red-700">{MSG[error]}</p>}
          {ok && <p className="text-sm text-emerald-700">Contraseña actualizada.</p>}
          <input name="actual" type="password" required placeholder="Contraseña actual" className="w-full border rounded-lg p-2" />
          <input name="nueva" type="password" required minLength={10} placeholder="Nueva contraseña (mínimo 10)" className="w-full border rounded-lg p-2" />
          <button className="bg-emerald-700 text-white rounded-lg px-4 py-2">Cambiar contraseña</button>
        </form>)}
    </Shell>
  );
}
