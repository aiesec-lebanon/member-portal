-- AlterTable
ALTER TABLE "hour_logs" ADD COLUMN     "task_id" TEXT;

-- CreateTable
CREATE TABLE "clickup_accounts" (
    "id" UUID NOT NULL,
    "clickup_id" INTEGER NOT NULL,
    "username" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clickup_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clickup_tokens" (
    "account_id" UUID NOT NULL,
    "sealed" BYTEA NOT NULL,

    CONSTRAINT "clickup_tokens_pkey" PRIMARY KEY ("account_id")
);

-- CreateTable
CREATE TABLE "clickup_lists" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT,
    "account_id" UUID,
    "office_id" INTEGER NOT NULL,
    "statuses" JSONB NOT NULL,
    "done_statuses" TEXT[],
    "syncing_since" TIMESTAMP(3),
    "synced_at" TIMESTAMP(3),
    "sync_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clickup_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clickup_tasks" (
    "id" TEXT NOT NULL,
    "list_id" TEXT,
    "office_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "due_on" DATE,
    "done_on" DATE,
    "estimate" INTEGER,
    "seen_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clickup_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clickup_users" (
    "id" INTEGER NOT NULL,
    "email" TEXT,
    "username" TEXT,
    "person_id" INTEGER,
    "linked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "clickup_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clickup_assignees" (
    "task_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "minutes" SMALLINT,
    "set_by_id" INTEGER,
    "set_at" TIMESTAMP(3),

    CONSTRAINT "clickup_assignees_pkey" PRIMARY KEY ("task_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clickup_accounts_clickup_id_key" ON "clickup_accounts"("clickup_id");

-- CreateIndex
CREATE INDEX "clickup_tasks_list_id_idx" ON "clickup_tasks"("list_id");

-- CreateIndex
CREATE INDEX "clickup_tasks_done_on_idx" ON "clickup_tasks"("done_on");

-- CreateIndex
CREATE INDEX "clickup_users_person_id_idx" ON "clickup_users"("person_id");

-- CreateIndex
CREATE INDEX "clickup_users_email_idx" ON "clickup_users"("email");

-- CreateIndex
CREATE INDEX "clickup_assignees_user_id_idx" ON "clickup_assignees"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "hour_logs_task_id_person_id_key" ON "hour_logs"("task_id", "person_id");

-- AddForeignKey
ALTER TABLE "hour_logs" ADD CONSTRAINT "hour_logs_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "clickup_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_tokens" ADD CONSTRAINT "clickup_tokens_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "clickup_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_lists" ADD CONSTRAINT "clickup_lists_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "clickup_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_lists" ADD CONSTRAINT "clickup_lists_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_tasks" ADD CONSTRAINT "clickup_tasks_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "clickup_lists"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_tasks" ADD CONSTRAINT "clickup_tasks_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_users" ADD CONSTRAINT "clickup_users_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_assignees" ADD CONSTRAINT "clickup_assignees_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "clickup_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_assignees" ADD CONSTRAINT "clickup_assignees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "clickup_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clickup_assignees" ADD CONSTRAINT "clickup_assignees_set_by_id_fkey" FOREIGN KEY ("set_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Hours from a ClickUp task can run past a day and need not be whole half hours.
ALTER TABLE "hour_logs" DROP CONSTRAINT "hour_logs_minutes";
ALTER TABLE "hour_logs" ADD CONSTRAINT "hour_logs_minutes" CHECK ("minutes" BETWEEN 1 AND 12000);

ALTER TABLE "clickup_accounts" ADD CONSTRAINT "clickup_accounts_text" CHECK ("clickup_id" > 0 AND char_length("username") BETWEEN 1 AND 100);
ALTER TABLE "clickup_tokens" ADD CONSTRAINT "clickup_tokens_size" CHECK (octet_length("sealed") BETWEEN 30 AND 1024);
ALTER TABLE "clickup_lists" ADD CONSTRAINT "clickup_lists_text" CHECK (
  "id" ~ '^[0-9]{1,20}$' AND char_length("name") BETWEEN 1 AND 300 AND char_length(coalesce("path", '')) <= 300
  AND char_length(coalesce("sync_error", '')) <= 40 AND cardinality("done_statuses") <= 50
);
ALTER TABLE "clickup_tasks" ADD CONSTRAINT "clickup_tasks_text" CHECK (
  "id" ~ '^[A-Za-z0-9_-]{1,64}$' AND char_length("name") BETWEEN 1 AND 300 AND char_length("status") BETWEEN 1 AND 100
  AND ("estimate" IS NULL OR "estimate" BETWEEN 1 AND 12000)
);
ALTER TABLE "clickup_users" ADD CONSTRAINT "clickup_users_text" CHECK ("id" > 0 AND char_length(coalesce("email", '')) <= 320 AND char_length(coalesce("username", '')) <= 100);
ALTER TABLE "clickup_assignees" ADD CONSTRAINT "clickup_assignees_minutes" CHECK (
  ("minutes" IS NULL OR ("minutes" BETWEEN 15 AND 12000 AND "minutes" % 15 = 0)) AND (("minutes" IS NULL) = ("set_at" IS NULL))
);

ALTER TABLE "clickup_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clickup_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clickup_lists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clickup_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clickup_users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clickup_assignees" ENABLE ROW LEVEL SECURITY;
