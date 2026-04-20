-- Run in Supabase Dashboard → SQL → New query.
-- Fixes: "new row violates row-level security policy" on Storage upload to `loan_documents`.
--
-- Prerequisites: bucket `loan_documents` exists (Storage → Buckets).
-- If a policy with the same name already exists, drop it first or rename below.

-- Authenticated users can upload (app uses the user JWT as Bearer token).
CREATE POLICY "loan_documents_authenticated_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'loan_documents');

-- Authenticated users can read objects in this bucket (optional; useful for private buckets + in-app fetch).
CREATE POLICY "loan_documents_authenticated_select"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'loan_documents');

-- If the bucket is "Public" and you use /object/public/... URLs, allow anonymous reads:
CREATE POLICY "loan_documents_public_select"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'loan_documents');

-- Optional: allow users to update/delete their own uploads (replace file in app).
-- CREATE POLICY "loan_documents_authenticated_update"
--   ON storage.objects FOR UPDATE TO authenticated
--   USING (bucket_id = 'loan_documents') WITH CHECK (bucket_id = 'loan_documents');
-- CREATE POLICY "loan_documents_authenticated_delete"
--   ON storage.objects FOR DELETE TO authenticated
--   USING (bucket_id = 'loan_documents');
