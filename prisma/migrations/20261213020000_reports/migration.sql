-- CreateTable
CREATE TABLE "report_targets" (
    "office_id" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_targets_pkey" PRIMARY KEY ("office_id","term","metric"),
    CONSTRAINT "report_targets_term" CHECK ("term" ~ '^[0-9]{2}\.[0-9]{2}$'),
    CONSTRAINT "report_targets_metric" CHECK ("metric" IN ('members', 'joined', 'stayed', 'attendance', 'hours_per_member', 'reviews')),
    CONSTRAINT "report_targets_value" CHECK ("value" >= 0 AND ("metric" NOT IN ('stayed', 'attendance', 'reviews') OR "value" <= 100))
);

-- AddForeignKey
ALTER TABLE "report_targets" ADD CONSTRAINT "report_targets_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Only the server connects; the Supabase API can't read it.
ALTER TABLE "report_targets" ENABLE ROW LEVEL SECURITY;

-- Two report rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup', 'meet', 'attendance', 'announce', 'checkin', 'review', 'talent', 'reports', 'targets'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'reports'), ('mcp', 'targets'),
  ('mcvp_mxp', 'reports'), ('mcvp_mxp', 'targets'),
  ('mcvp_other', 'reports'),
  ('lcp', 'reports'), ('lcp', 'targets'),
  ('lcvp_mxp', 'reports'),
  ('lcvp_other', 'reports')
ON CONFLICT DO NOTHING;
