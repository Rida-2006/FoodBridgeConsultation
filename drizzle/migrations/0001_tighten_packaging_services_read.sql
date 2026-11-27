DROP POLICY IF EXISTS "browse services" ON public.packaging_services;
CREATE POLICY "browse services" ON public.packaging_services FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
REVOKE SELECT ON public.packaging_services FROM anon;