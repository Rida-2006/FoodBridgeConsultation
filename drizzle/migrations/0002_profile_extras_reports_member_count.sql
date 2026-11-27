ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS full_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_path text,
  ADD COLUMN IF NOT EXISTS org_about text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS org_website text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS org_size text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS org_founded text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS a11y_text text NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS a11y_contrast boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS a11y_motion boolean NOT NULL DEFAULT false;

CREATE TABLE public.issue_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL,
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 2000),
  page text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.issue_reports TO authenticated;
GRANT ALL ON public.issue_reports TO service_role;
ALTER TABLE public.issue_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reports read" ON public.issue_reports FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own reports insert" ON public.issue_reports FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'open');

CREATE OR REPLACE FUNCTION public.member_count() RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*) FROM auth.users WHERE last_sign_in_at IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.member_count() FROM public;
GRANT EXECUTE ON FUNCTION public.member_count() TO anon, authenticated;

CREATE POLICY "own avatar read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own avatar insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own avatar update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own avatar delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);