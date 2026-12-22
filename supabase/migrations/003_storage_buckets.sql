-- ============================================================================
-- NFC Code — Storage Buckets & Policies (Migration 003)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'nfc-assets',
  'nfc-assets',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- Public read access for landing page logos, menu food images, and QR branding assets
CREATE POLICY "Public read access for nfc-assets"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'nfc-assets');

-- Admin-only upload, update, and delete on nfc-assets (including upsert requirement: INSERT + SELECT + UPDATE)
CREATE POLICY "Admins can upload to nfc-assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'nfc-assets' AND private.is_admin());

CREATE POLICY "Admins can update nfc-assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'nfc-assets' AND private.is_admin())
  WITH CHECK (bucket_id = 'nfc-assets' AND private.is_admin());

CREATE POLICY "Admins can delete nfc-assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'nfc-assets' AND private.is_admin());
