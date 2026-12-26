-- Like every other table: no access through the Supabase API, only through the app.
ALTER TABLE "tours_seen" ENABLE ROW LEVEL SECURITY;
