DROP POLICY IF EXISTS "browse services" ON public.packaging_services;
CREATE POLICY "partner reads own services" ON public.packaging_services FOR SELECT TO authenticated USING (owner_id = auth.uid());

CREATE OR REPLACE FUNCTION public.browse_packaging_services()
RETURNS TABLE (id uuid, partner_name text, service_type text, area text, price numeric, created_at timestamptz, is_mine boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.partner_name, s.service_type, s.area, s.price, s.created_at, (s.owner_id = auth.uid())
  FROM public.packaging_services s
  WHERE auth.uid() IS NOT NULL
  ORDER BY s.created_at
$$;
REVOKE EXECUTE ON FUNCTION public.browse_packaging_services() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.browse_packaging_services() TO authenticated;