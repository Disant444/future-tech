-- ═══════════════════════════════════════════════════════════════════════
-- Future Tech · Quitar los datos de demostración de seed-demo.sql
-- Supabase → SQL Editor → New query → pega todo → Run.
--
-- Solo borra los 7 clientes (empresas que terminan en "Demo…") y los
-- 5 servicios de la demo. Si un cliente de demo ya tiene cotizaciones o
-- facturas, la base de datos NO lo borrará (protege el historial):
-- elimina primero esas cotizaciones desde la app.
-- ═══════════════════════════════════════════════════════════════════════

delete from public.clients
where email in (
  'maria.fernandez@example.com', 'jose.pena@example.com', 'ana.rodriguez@example.org',
  'carlos.gomez@example.net', 'laura.restrepo@example.com',
  'michael.johnson@example.com', 'emily.carter@example.org'
);

delete from public.services
where name in (
  'Sitio web corporativo', 'App móvil iOS y Android', 'Automatización de facturación',
  'Chatbot con IA para WhatsApp', 'Soporte técnico remoto'
);
