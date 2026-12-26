-- Sync now, bug reports and usage counts.
-- CreateEnum
CREATE TYPE "BugStatus" AS ENUM ('NEW', 'LOOKING', 'FIXED', 'WONT_FIX');

-- AlterTable
ALTER TABLE "sync_runs" ADD COLUMN     "requested_by" INTEGER;

-- CreateTable
CREATE TABLE "bug_reports" (
    "id" UUID NOT NULL,
    "reporter_id" INTEGER NOT NULL,
    "what" TEXT NOT NULL,
    "page" TEXT,
    "browser" TEXT,
    "status" "BugStatus" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bug_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bug_images" (
    "report_id" UUID NOT NULL,
    "bytes" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "bug_images_pkey" PRIMARY KEY ("report_id")
);

-- CreateTable
CREATE TABLE "usage_days" (
    "day" DATE NOT NULL,
    "feature" TEXT NOT NULL,
    "person_id" INTEGER NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "usage_days_pkey" PRIMARY KEY ("day","feature","person_id")
);

-- CreateIndex
CREATE INDEX "bug_reports_status_created_at_idx" ON "bug_reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "bug_reports_reporter_id_idx" ON "bug_reports"("reporter_id");

-- CreateIndex
CREATE INDEX "usage_days_person_id_idx" ON "usage_days"("person_id");

-- AddForeignKey
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bug_reports" ADD CONSTRAINT "bug_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bug_images" ADD CONSTRAINT "bug_images_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "bug_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_days" ADD CONSTRAINT "usage_days_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bug_reports" ADD CONSTRAINT "bug_reports_what" CHECK (char_length("what") BETWEEN 1 AND 3000);
ALTER TABLE "bug_reports" ADD CONSTRAINT "bug_reports_page" CHECK (char_length("page") <= 300);
ALTER TABLE "bug_reports" ADD CONSTRAINT "bug_reports_browser" CHECK (char_length("browser") <= 300);
ALTER TABLE "bug_images" ADD CONSTRAINT "bug_images_size" CHECK (octet_length("bytes") <= 3145728 AND "width" BETWEEN 1 AND 2000 AND "height" BETWEEN 1 AND 2000);
ALTER TABLE "usage_days" ADD CONSTRAINT "usage_days_feature" CHECK ("feature" ~ '^[a-z-]+(/[a-z-]+)?$');
ALTER TABLE "usage_days" ADD CONSTRAINT "usage_days_views" CHECK ("views" > 0);

ALTER TABLE "bug_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bug_images" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usage_days" ENABLE ROW LEVEL SECURITY;
