-- An MC manager (MCM) has the same access as the MCVP of the same function; only the title differs.
INSERT INTO "role_rules" ("id", "role_name", "office_kind", "tier", "updated_at") VALUES
  (gen_random_uuid(), 'MCM', 'MC', 'MCVP', now());
INSERT INTO "role_rules" ("id", "title_contains", "office_kind", "tier", "updated_at") VALUES
  (gen_random_uuid(), 'MCM', 'MC', 'MCVP', now()),
  (gen_random_uuid(), 'MCVP IM', 'MC', 'PLATFORM_ADMIN', now()),
  (gen_random_uuid(), 'MCVP IM', 'MC', 'DPO', now());

-- The IM leads like the other MCVPs and MCMs, on top of running the portal.
INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcm_im', 'interview'), ('mcm_im', 'meet'), ('mcm_im', 'events'), ('mcm_im', 'announce'), ('mcm_im', 'reports')
ON CONFLICT DO NOTHING;
