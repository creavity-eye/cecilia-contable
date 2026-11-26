# Cecilia · Contabilidad automatizada conectada a World Office Cloud

Plataforma web para una cadena de restaurantes: la dueña ve y controla todas las sedes, el contador aprueba y los colaboradores cargan soportes. Lo aprobado se envía a World Office Cloud por API.

- Demo en vivo: https://cecilia-production.up.railway.app
- Mapa de la solución: [docs/MAPA.md](docs/MAPA.md) · Brief contra lo construido: [docs/BRIEF_V2_CHECKLIST.md](docs/BRIEF_V2_CHECKLIST.md)
- Del token a la operación: [docs/PUESTA_EN_MARCHA.md](docs/PUESTA_EN_MARCHA.md)
- Qué puede fallar y cómo está cubierto: [docs/RIESGOS.md](docs/RIESGOS.md)
- Costos: [docs/COSTOS.md](docs/COSTOS.md) · Migración: [docs/MIGRACION.md](docs/MIGRACION.md) · Manual de uso: [docs/ONBOARDING.md](docs/ONBOARDING.md)
- Guion del video: [docs/GUION_VIDEO.md](docs/GUION_VIDEO.md)

## Modos
| | Demo (concurso) | Producción |
|---|---|---|
| Se activa | sin `SESSION_SECRET` (o con `DEMO=1`) | con `SESSION_SECRET` |
| Entrada | se elige el usuario | correo + contraseña |
| Datos | de prueba, 3 sedes | reales, vacíos al inicio |
| World Office | simulado | `WO_MODO=real` + token |

## Desarrollo
```
npm install
npm run dev
```
Stack: Next.js 16 (App Router, server actions), TypeScript y Tailwind. Sin base de datos externa: los datos van en un archivo JSON dentro de un volumen persistente y las sesiones se firman con `node:crypto`.
