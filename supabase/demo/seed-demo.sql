-- ═══════════════════════════════════════════════════════════════════════
-- Future Tech · Datos de demostración
-- 5 servicios y 7 clientes genéricos (República Dominicana, Colombia y
-- Estados Unidos). Empresas, personas, correos y teléfonos son FICTICIOS:
--   · correos en dominios reservados para ejemplos (example.com/.org/.net)
--   · teléfonos en rangos 555-01xx reservados para ficción
--
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo → Run.
-- Se puede ejecutar varias veces: no crea duplicados.
-- Para quitarlos después: supabase/demo/remove-demo.sql
-- ═══════════════════════════════════════════════════════════════════════

-- Servicios (precios base en RD$, sin ITBIS)
insert into public.services (name, category, unit, base_price, description) values
  ('Sitio web corporativo',            'Desarrollo web',             'Proyecto', 85000,
   'Sitio responsive de hasta 8 secciones, formulario de contacto y optimización SEO básica.'),
  ('App móvil iOS y Android',          'Aplicaciones móviles',       'Proyecto', 420000,
   'Aplicación multiplataforma con panel de administración y publicación en tiendas.'),
  ('Automatización de facturación',    'Automatización de procesos', 'Proyecto', 120000,
   'Flujo automático de emisión, envío y seguimiento de facturas conectado a tus sistemas.'),
  ('Chatbot con IA para WhatsApp',     'Chatbots con IA',            'Mes',      18500,
   'Asistente conversacional 24/7 entrenado con la información de tu negocio.'),
  ('Soporte técnico remoto',           'Soporte técnico',            'Hora',     2500,
   'Atención remota por técnico certificado, con reporte de cada incidencia.')
on conflict do nothing;

-- Clientes (name = persona de contacto, company = empresa)
insert into public.clients (name, company, email, phone, address) values
  -- República Dominicana
  ('María Fernández',  'Comercial Caribe Demo SRL',      'maria.fernandez@example.com',   '+1 809 555 0101',
   'Av. Winston Churchill 100, Piantini, Santo Domingo, República Dominicana'),
  ('José Peña',        'Distribuidora Cibao Demo',       'jose.pena@example.com',         '+1 829 555 0102',
   'Calle del Sol 25, Santiago de los Caballeros, República Dominicana'),
  ('Ana Rodríguez',    'Clínica Bienestar Demo',         'ana.rodriguez@example.org',     '+1 849 555 0103',
   'Av. España 40, Punta Cana, La Altagracia, República Dominicana'),
  -- Colombia
  ('Carlos Gómez',     'Andina Logística Demo SAS',      'carlos.gomez@example.net',      '+57 601 555 0104',
   'Carrera 7 # 80-20, Bogotá, Colombia'),
  ('Laura Restrepo',   'Café Montaña Demo SAS',          'laura.restrepo@example.com',    '+57 604 555 0105',
   'Calle 10 # 43-50, El Poblado, Medellín, Colombia'),
  -- Estados Unidos
  ('Michael Johnson',  'Sunrise Retail Demo LLC',        'michael.johnson@example.com',   '+1 305 555 0106',
   '200 Biscayne Blvd, Miami, FL 33131, Estados Unidos'),
  ('Emily Carter',     'Hudson Consulting Demo Inc.',    'emily.carter@example.org',      '+1 212 555 0107',
   '350 Fifth Avenue, New York, NY 10118, Estados Unidos')
on conflict do nothing;

-- Comprobación
select 'servicios' as tabla, count(*) as total from public.services
union all
select 'clientes', count(*) from public.clients;
