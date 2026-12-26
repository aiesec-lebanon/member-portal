-- Starting rules for the GIS role codes. Platform admins can change them later.
INSERT INTO "role_rules" ("id", "role_name", "office_kind", "tier", "scope_function", "updated_at") VALUES
  (gen_random_uuid(), 'MCP', 'MC', 'MCVP', 'Presidency', now()),
  (gen_random_uuid(), 'MCVP', 'MC', 'MCVP', NULL, now()),
  (gen_random_uuid(), 'LCP', 'LC', 'LCP', NULL, now()),
  (gen_random_uuid(), 'LCVP', 'LC', 'LCVP', NULL, now()),
  (gen_random_uuid(), 'TL', NULL, 'TEAM_LEADER', NULL, now());
