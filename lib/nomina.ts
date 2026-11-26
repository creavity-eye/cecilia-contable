// Módulo 3: liquidación de nómina (horas extra, recargos, prestaciones, seguridad social) y su causación.
// La transmisión de nómina electrónica a la DIAN sigue en World Office / proveedor actual (como pide el brief).
// TODOS los parámetros son configurables por el contador. Los valores de abajo son de EJEMPLO y deben verificarse
// contra la norma vigente (SMMLV y auxilio de transporte 2026, Ley 2466 de 2025 sobre recargos y jornada).

export const PARAMS = {
  smmlv: 1_750_905,            // 2026: Decreto 159 de 2026 (antes Dec. 1469/2025) — ver docs/FUENTES.md
  auxilioTransporte: 249_095,  // 2026: Decreto 1470 de 2025
  horasMes: 210,               // 42 h/semana desde el 15-jul-2026 (Ley 2101 de 2021)
  recargos: { extraDiurna: 0.25, extraNocturna: 0.75, nocturno: 0.35, dominical: 0.9 }, // dominical 90 % jul-2026→jun-2027 (Ley 2466 de 2025); nocturno desde las 7 p. m.
  empleado: { salud: 0.04, pension: 0.04 },
  empleador: { pension: 0.12, arl: 0.00522, caja: 0.04 }, // salud, ICBF y SENA exonerados (ET art. 114-1) si aplica: VERIFICAR
  provisiones: { cesantias: 0.0833, interesesCesantias: 0.12, prima: 0.0833, vacaciones: 0.0417 },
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
  const dedSalud = ibc * p.empleado.salud, dedPension = ibc * p.empleado.pension;
  const deducciones = dedSalud + dedPension;
  const neto = devengado - deducciones;
  const ap = { pension: ibc * p.empleador.pension, arl: ibc * p.empleador.arl, caja: ibc * p.empleador.caja };
  const aportes = ap.pension + ap.arl + ap.caja;
  const basePrest = ibc + auxilio;
  const cesantias = basePrest * p.provisiones.cesantias;
  const prov = {
    // Intereses: 12 % anual sobre las cesantías (Ley 52 de 1975). Provisión del mes = cesantías del mes × 12 %.
    cesantias, intereses: cesantias * p.provisiones.interesesCesantias,
    prima: basePrest * p.provisiones.prima, vacaciones: e.salario * p.provisiones.vacaciones,
  };
  const avisos: string[] = [];
  if (e.salario < p.smmlv) avisos.push("Salario por debajo del mínimo configurado.");
  const totalExtras = e.horas.extraDiurna + e.horas.extraNocturna;
  if (totalExtras > 48) avisos.push("Más de 48 horas extra en el mes: revisar límite legal.");
  return { e, valorHora, recargos, auxilio, ibc, devengado, dedSalud, dedPension, deducciones, neto, ap, aportes, prov, avisos,
    costoEmpresa: devengado + aportes + Object.values(prov).reduce((a, b) => a + b, 0) };
}

export function empleadosPrueba(sedeIds: string[]): Empleado[] {
  const base = [["Cocinero(a) jefe", 3_200_000], ["Auxiliar de cocina", 1_750_905], ["Mesero(a)", 1_800_000], ["Cajero(a)", 1_900_000], ["Administrador(a)", 4_200_000]] as const;
  const nombres = ["Ana", "Luis", "Marta", "Jorge", "Paola", "Diego", "Sara", "Iván", "Lucía", "Óscar", "Rosa", "Camilo", "Nora", "Felipe", "Julia", "Andrés", "Carolina", "Mateo", "Valentina", "Sebastián"];
  const apellidos = ["Gómez", "Rodríguez", "Martínez", "López", "García", "Pérez", "Ramírez", "Torres", "Díaz", "Vargas", "Moreno", "Rojas", "Castro", "Herrera", "Suárez"];
  // Nombre derivado del id de la sede (hash) para que la 4.ª sede en adelante no repita los de las primeras.
  const hash = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return sedeIds.flatMap((s, i) => base.map(([cargo, salario], j) => {
    const h = i < 3 ? i * 5 : hash(s);
    return {
    id: `e-${s}-${j}`, nombre: `${nombres[(h + j) % nombres.length]} ${apellidos[(h * 7 + j) % apellidos.length]}`, cargo, sedeId: s, salario,
    horas: { extraDiurna: (i + j) % 4 * 3, extraNocturna: j === 1 ? 6 + i : 0, nocturno: j < 3 ? 12 : 0, dominical: j < 4 ? 16 : 0 },
  }; }));
}

// Asiento de causación de nómina por sede (cuentas PUC propuestas, a validar con el contador).
// Incluye aportes del empleador y provisiones de prestaciones. Salud, ICBF y SENA del empleador: exonerados
// (ET art. 114-1) en este ejemplo. La última línea (salarios por pagar) absorbe el redondeo: débitos = créditos.
export function asientoNomina(liqs: ReturnType<typeof liquidar>[], centroCosto: string) {
  type L = ReturnType<typeof liquidar>;
  const s = (f: (l: L) => number) => Math.round(liqs.reduce((a, l) => a + f(l), 0));
  const lineas = [
    { cuenta: "510506", nombre: "Sueldos", debito: s((l) => l.e.salario), credito: 0 },
    { cuenta: "510515", nombre: "Horas extra y recargos", debito: s((l) => l.recargos), credito: 0 },
    { cuenta: "510527", nombre: "Auxilio de transporte", debito: s((l) => l.auxilio), credito: 0 },
    { cuenta: "510530", nombre: "Cesantías", debito: s((l) => l.prov.cesantias), credito: 0 },
    { cuenta: "510533", nombre: "Intereses sobre cesantías", debito: s((l) => l.prov.intereses), credito: 0 },
    { cuenta: "510536", nombre: "Prima de servicios", debito: s((l) => l.prov.prima), credito: 0 },
    { cuenta: "510539", nombre: "Vacaciones", debito: s((l) => l.prov.vacaciones), credito: 0 },
    { cuenta: "510568", nombre: "Aportes ARL", debito: s((l) => l.ap.arl), credito: 0 },
    { cuenta: "510570", nombre: "Aportes a fondos de pensiones", debito: s((l) => l.ap.pension), credito: 0 },
    { cuenta: "510572", nombre: "Aportes caja de compensación", debito: s((l) => l.ap.caja), credito: 0 },
    { cuenta: "237005", nombre: "Aportes a EPS (salud empleados)", debito: 0, credito: s((l) => l.dedSalud) },
    { cuenta: "237006", nombre: "Aportes a ARL", debito: 0, credito: s((l) => l.ap.arl) },
    { cuenta: "237010", nombre: "Aportes caja de compensación", debito: 0, credito: s((l) => l.ap.caja) },
    { cuenta: "238030", nombre: "Fondos de pensiones (empleado y empresa)", debito: 0, credito: s((l) => l.dedPension + l.ap.pension) },
    { cuenta: "261005", nombre: "Provisión cesantías", debito: 0, credito: s((l) => l.prov.cesantias) },
    { cuenta: "261010", nombre: "Provisión intereses sobre cesantías", debito: 0, credito: s((l) => l.prov.intereses) },
    { cuenta: "261015", nombre: "Provisión vacaciones", debito: 0, credito: s((l) => l.prov.vacaciones) },
    { cuenta: "261020", nombre: "Provisión prima de servicios", debito: 0, credito: s((l) => l.prov.prima) },
  ];
  const debitos = lineas.reduce((a, l) => a + l.debito, 0);
  const creditosSinNeto = lineas.reduce((a, l) => a + l.credito, 0);
  lineas.push({ cuenta: "250505", nombre: "Salarios por pagar", debito: 0, credito: debitos - creditosSinNeto });
  const creditos = lineas.reduce((a, l) => a + l.credito, 0);
  return { lineas: lineas.map((x) => ({ ...x, centroCosto })), debitos, creditos, cuadra: debitos === creditos,
    costoEmpresa: s((l) => l.costoEmpresa) };
}
