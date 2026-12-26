-- The MCM IM runs the platform and acts as data protection officer.
INSERT INTO "role_rules" ("id", "title_contains", "office_kind", "tier", "updated_at") VALUES
  (gen_random_uuid(), 'MCM IM', 'MC', 'PLATFORM_ADMIN', now()),
  (gen_random_uuid(), 'MCM IM', 'MC', 'DPO', now());
