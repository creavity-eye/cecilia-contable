// Módulo 3: liquidación de nómina (horas extra, recargos, prestaciones, seguridad social) y su causación.
// La transmisión de nómina electrónica a la DIAN sigue en World Office / proveedor actual (como pide el brief).
// TODOS los parámetros son configurables por el contador. Los valores de abajo son de EJEMPLO y deben verificarse
// contra la norma vigente (SMMLV y auxilio de transporte 2026, Ley 2466 de 2025 sobre recargos y jornada).

export const PARAMS = {
  smmlv: 1_423_500,            // VERIFICAR decreto SMMLV 2026
  auxilioTransporte: 200_000,  // VERIFICAR decreto 2026
  horasMes: 220,               // VERIFICAR jornada vigente (Ley 2101 de 2021)
  recargos: { extraDiurna: 0.25, extraNocturna: 0.75, nocturno: 0.35, dominical: 0.8 }, // VERIFICAR Ley 2466/2025
  empleado: { salud: 0.04, pension: 0.04 },
  empleador: { pension: 0.12, arl: 0.00522, caja: 0.04 }, // salud, ICBF y SENA exonerados (ET art. 114-1) si aplica: VERIFICAR
  provisiones: { cesantias: 0.0833, interesesCesantias: 0.01, prima: 0.0833, vacaciones: 0.0417 },
};

export interface Empleado { id: string; nombre: string; cargo: string; sedeId: string; salario: number;
  horas: { extraDiurna: number; extraNocturna: number; nocturno: number; dominical: number } }

export function liquidar(e: Empleado, p = PARAMS) {
  const valorHora = e.salario / p.horasMes;
  const recargos = Object.entries(e.horas).reduce((a, [k, h]) => {
    const factor = k.startsWith("extra") ? 1 + p.recargos[k as keyof typeof p.recargos] : p.recargos[k as keyof typeof p.recargos];
    return a + h * valorHora * factor;
  }, 0);
  const auxilio = e.salario <= 2 * p.smmlv ? p.auxilioTransporte : 0;
  const ibc = e.salario + recargos;
  const devengado = ibc + auxilio;
  const deducciones = ibc * (p.empleado.salud + p.empleado.pension);
  const neto = devengado - deducciones;
  const aportes = ibc * (p.empleador.pension + p.empleador.arl + p.empleador.caja);
  const basePrest = ibc + auxilio;
  const prov = {
    cesantias: basePrest * p.provisiones.cesantias, intereses: basePrest * p.provisiones.cesantias * p.provisiones.interesesCesantias * 12 / 12,
    prima: basePrest * p.provisiones.prima, vacaciones: e.salario * p.provisiones.vacaciones,
  };
  const avisos: string[] = [];
  if (e.salario < p.smmlv) avisos.push("Salario por debajo del mínimo configurado.");
  const totalExtras = e.horas.extraDiurna + e.horas.extraNocturna;
  if (totalExtras > 48) avisos.push("Más de 48 horas extra en el mes: revisar límite legal.");
  return { e, valorHora, recargos, auxilio, ibc, devengado, deducciones, neto, aportes, prov, avisos,
    costoEmpresa: devengado + aportes + Object.values(prov).reduce((a, b) => a + b, 0) };
}

export function empleadosPrueba(sedeIds: string[]): Empleado[] {
  const base = [["Cocinero(a) jefe", 2_800_000], ["Auxiliar de cocina", 1_423_500], ["Mesero(a)", 1_500_000], ["Cajero(a)", 1_600_000], ["Administrador(a)", 3_500_000]] as const;
  const nombres = ["Ana", "Luis", "Marta", "Jorge", "Paola", "Diego", "Sara", "Iván", "Lucía", "Óscar", "Rosa", "Camilo", "Nora", "Felipe", "Julia"];
  return sedeIds.flatMap((s, i) => base.map(([cargo, salario], j) => ({
    id: `e-${s}-${j}`, nombre: nombres[(i * 5 + j) % nombres.length], cargo, sedeId: s, salario,
    horas: { extraDiurna: (i + j) % 4 * 3, extraNocturna: j === 1 ? 6 + i : 0, nocturno: j < 3 ? 12 : 0, dominical: j < 4 ? 16 : 0 },
  })));
}

// Asiento de causación de nómina por sede (cuentas PUC propuestas, a validar con el contador)
export function asientoNomina(liqs: ReturnType<typeof liquidar>[], centroCosto: string) {
  const s = (f: (l: ReturnType<typeof liquidar>) => number) => Math.round(liqs.reduce((a, l) => a + f(l), 0));
  return [
    { cuenta: "510506", nombre: "Sueldos", debito: s((l) => l.e.salario), credito: 0 },
    { cuenta: "510515", nombre: "Horas extra y recargos", debito: s((l) => l.recargos), credito: 0 },
    { cuenta: "510527", nombre: "Auxilio de transporte", debito: s((l) => l.auxilio), credito: 0 },
    { cuenta: "237005", nombre: "Aportes salud y pensión empleados", debito: 0, credito: s((l) => l.deducciones) },
    { cuenta: "250505", nombre: "Salarios por pagar", debito: 0, credito: s((l) => l.neto) },
  ].map((x) => ({ ...x, centroCosto }));
}
