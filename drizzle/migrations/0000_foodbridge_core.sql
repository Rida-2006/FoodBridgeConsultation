CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  business text NOT NULL DEFAULT '',
  area text NOT NULL DEFAULT 'Toronto',
  account_type text NOT NULL DEFAULT 'buyer' CHECK (account_type IN ('buyer','vendor','partner')),
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1), ''), 80))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.food_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid,
  vendor_name text NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  category text NOT NULL,
  area text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price > 0 AND price < 100000),
  qty integer NOT NULL CHECK (qty >= 0),
  unit text NOT NULL DEFAULT 'item',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_listings TO authenticated;
GRANT ALL ON public.food_listings TO service_role;
ALTER TABLE public.food_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "browse listings" ON public.food_listings FOR SELECT TO authenticated USING (active OR owner_id = auth.uid());
CREATE POLICY "vendor insert" ON public.food_listings FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "vendor update" ON public.food_listings FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "vendor delete" ON public.food_listings FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE TABLE public.packaging_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid,
  partner_name text NOT NULL,
  service_type text NOT NULL,
  area text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price > 0 AND price < 100000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.packaging_services TO authenticated;
GRANT ALL ON public.packaging_services TO service_role;
ALTER TABLE public.packaging_services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "browse services" ON public.packaging_services FOR SELECT TO authenticated USING (true);
CREATE POLICY "partner insert" ON public.packaging_services FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "partner update" ON public.packaging_services FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "partner delete" ON public.packaging_services FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE TABLE public.service_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.packaging_services(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  booked_by uuid,
  booked_at timestamptz,
  confirmed boolean NOT NULL DEFAULT false,
  UNIQUE (service_id, starts_at)
);
GRANT SELECT, INSERT, DELETE ON public.service_slots TO authenticated;
GRANT ALL ON public.service_slots TO service_role;
ALTER TABLE public.service_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "see open or own slots" ON public.service_slots FOR SELECT TO authenticated USING (
  booked_by IS NULL OR booked_by = auth.uid()
  OR EXISTS (SELECT 1 FROM public.packaging_services s WHERE s.id = service_id AND s.owner_id = auth.uid()));
CREATE POLICY "partner adds slots" ON public.service_slots FOR INSERT TO authenticated WITH CHECK (
  booked_by IS NULL AND EXISTS (SELECT 1 FROM public.packaging_services s WHERE s.id = service_id AND s.owner_id = auth.uid()));
CREATE POLICY "partner deletes open slots" ON public.service_slots FOR DELETE TO authenticated USING (
  booked_by IS NULL AND EXISTS (SELECT 1 FROM public.packaging_services s WHERE s.id = service_id AND s.owner_id = auth.uid()));

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no bigint GENERATED ALWAYS AS IDENTITY,
  buyer_id uuid NOT NULL,
  listing_id uuid REFERENCES public.food_listings(id) ON DELETE SET NULL,
  vendor_id uuid,
  item_name text NOT NULL,
  qty integer NOT NULL CHECK (qty > 0),
  total numeric(10,2) NOT NULL,
  step integer NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 4),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "buyer or vendor sees order" ON public.orders FOR SELECT TO authenticated USING (buyer_id = auth.uid() OR vendor_id = auth.uid());

CREATE TABLE public.consultations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  topic text NOT NULL CHECK (char_length(topic) BETWEEN 2 AND 80),
  mode text NOT NULL CHECK (mode IN ('Video call','Phone','In person')),
  starts_at timestamptz NOT NULL,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX consultations_one_per_slot ON public.consultations (starts_at) WHERE status = 'booked';
GRANT SELECT ON public.consultations TO authenticated;
GRANT ALL ON public.consultations TO service_role;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own consultations" ON public.consultations FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Safe actions
CREATE OR REPLACE FUNCTION public.place_order(_listing uuid, _qty int) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l public.food_listings; oid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _qty < 1 OR _qty > 500 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
  SELECT * INTO l FROM public.food_listings WHERE id = _listing AND active FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Listing unavailable'; END IF;
  IF l.owner_id = auth.uid() THEN RAISE EXCEPTION 'You cannot order your own listing'; END IF;
  IF l.qty < _qty THEN RAISE EXCEPTION 'Only % left', l.qty; END IF;
  UPDATE public.food_listings SET qty = qty - _qty WHERE id = _listing;
  INSERT INTO public.orders (buyer_id, listing_id, vendor_id, item_name, qty, total)
  VALUES (auth.uid(), l.id, l.owner_id, l.name, _qty, round(l.price * _qty * 1.05, 2)) RETURNING id INTO oid;
  RETURN oid;
END $$;

CREATE OR REPLACE FUNCTION public.advance_order(_order uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.orders SET step = step + 1 WHERE id = _order AND vendor_id = auth.uid() AND step < 4;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.book_slot(_slot uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.service_slots SET booked_by = auth.uid(), booked_at = now()
  WHERE id = _slot AND booked_by IS NULL AND starts_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'That slot was just taken'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_slot(_slot uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.service_slots sl SET confirmed = true FROM public.packaging_services s
  WHERE sl.id = _slot AND s.id = sl.service_id AND s.owner_id = auth.uid() AND sl.booked_by IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.book_consultation(_starts timestamptz, _topic text, _mode text, _notes text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid; local_ts timestamp;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _starts < now() + interval '1 hour' THEN RAISE EXCEPTION 'Pick a time at least 1 hour from now'; END IF;
  local_ts := _starts AT TIME ZONE 'America/Toronto';
  IF extract(isodow FROM local_ts) > 5 OR extract(hour FROM local_ts) < 9 OR extract(hour FROM local_ts) > 16 OR extract(minute FROM local_ts) <> 0 THEN
    RAISE EXCEPTION 'Consultations run weekdays 9:00 to 17:00 on the hour';
  END IF;
  IF (SELECT count(*) FROM public.consultations WHERE user_id = auth.uid() AND status='booked' AND starts_at > now()) >= 3 THEN
    RAISE EXCEPTION 'You can hold up to 3 upcoming consultations';
  END IF;
  INSERT INTO public.consultations (user_id, topic, mode, starts_at, notes)
  VALUES (auth.uid(), _topic, _mode, _starts, coalesce(_notes,'')) RETURNING id INTO cid;
  RETURN cid;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'That time was just booked. Pick another.';
END $$;

CREATE OR REPLACE FUNCTION public.cancel_consultation(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.consultations SET status='cancelled' WHERE id=_id AND user_id=auth.uid() AND status='booked';
  IF NOT FOUND THEN RAISE EXCEPTION 'Not allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.taken_consultation_times(_from timestamptz, _to timestamptz) RETURNS SETOF timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT starts_at FROM public.consultations WHERE status='booked' AND starts_at BETWEEN _from AND _to;
$$;

REVOKE EXECUTE ON FUNCTION public.place_order, public.advance_order, public.book_slot, public.confirm_slot, public.book_consultation, public.cancel_consultation, public.taken_consultation_times FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order, public.advance_order, public.book_slot, public.confirm_slot, public.book_consultation, public.cancel_consultation, public.taken_consultation_times TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user FROM PUBLIC, anon, authenticated;

-- Sample data
INSERT INTO public.food_listings (vendor_name,name,category,area,price,qty,unit) VALUES
('Saffron Home Kitchen','Vegetable biryani trays','Prepared meals','Brampton',48,20,'tray'),
('Lagos Pot','Jollof rice party pack','Prepared meals','Etobicoke',65,12,'pack'),
('Little Jar Co.','Mango chutney, 250 ml','Sauces & spices','Mississauga',7.5,80,'jar'),
('Maple Crumb','Butter cookies box','Baked goods','Toronto',14,40,'box');

WITH s AS (INSERT INTO public.packaging_services (partner_name,service_type,area,price) VALUES
('SealRight Studio','Sealing','Etobicoke',35),('Portion Lab','Weighing','Mississauga',25),('BoxLine Packers','Cartoning','Vaughan',55) RETURNING id)
INSERT INTO public.service_slots (service_id, starts_at)
SELECT s.id, date_trunc('day', now()) + (d || ' days')::interval + interval '14 hours' FROM s, generate_series(2,6,2) d;