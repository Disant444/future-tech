# Future Tech · Cotizaciones y Facturación

Aplicación de cotizaciones y facturación construida con React + Vite, Tailwind CSS v4, Lucide React, Recharts y React Router.

## Ejecutar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Estructura

```
src/
├── assets/            Logo original de Future Tech (sin modificar)
├── components/
│   ├── layout/        AppLayout, Sidebar, Header
│   └── ui/            Button, Card, Badge, Field (Input/Select/Textarea/Toggle),
│                      Modal, ConfirmDialog, DataTable, StatCard, MiniStats,
│                      Avatar, Logo, EmptyState, RowActions
├── context/           ToastContext (notificaciones)
├── api/               Consultas a Supabase por módulo
├── lib/               Cliente Supabase, constantes y manejo de errores
├── hooks/useQuery.js  Carga de datos con estados de carga y error
├── pages/             Login, Dashboard, Clients, Services, Quotes, Invoices, Settings
└── utils/format.js    Moneda, fechas, totales
```

Los colores de marca están definidos como tokens en `src/index.css` (`@theme`):
`violet-brand #8054F6`, `lavender #B69AFF`, `sky-brand #75D9F5`, `navy #171A35`, `canvas #F1F0FF`,
y tonos pastel para tarjetas: `pastel-sky`, `pastel-lilac`, `pastel-orchid`, `pastel-peri`. Tipografía: Manrope.

Estilo: marco azul oscuro con riel de íconos, panel blanco de esquinas amplias y tarjetas pastel planas (sin sombras).

## Supabase (base de datos y autenticación)

Guía completa paso a paso: **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)**.

| Comando | Qué hace |
| --- | --- |
| `npm run db:test` | Prueba las migraciones en un Postgres local (no toca tu proyecto). |
| `npm run db:login` / `db:link` | Conecta la CLI con tu proyecto de Supabase. |
| `npm run db:push` | Aplica las migraciones de `supabase/migrations` al proyecto. |
| `npm run db:check` | Verifica conexión, tablas, RLS y acceso del administrador. |

- Cliente: `src/lib/supabase.js` (solo clave pública). Sesión: `src/context/AuthContext.jsx`.
- Todos los módulos leen y escriben en Supabase a través de `src/api/` (una función por operación).
- `src/lib/errors.js` traduce los errores de PostgreSQL/Supabase a mensajes claros.
- ITBIS, moneda y plazos se configuran en la tabla `company_settings` (pantalla Configuración).
