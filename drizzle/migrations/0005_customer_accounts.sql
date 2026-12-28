BEGIN;
CREATE TABLE public.customer_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  mobile text NOT NULL DEFAULT '',
  company_name text NOT NULL DEFAULT '',
  delivery_address text NOT NULL DEFAULT '',
  cart jsonb NOT NULL DEFAULT '[]'::jsonb,
  wishlist jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.quote_requests
  ADD COLUMN user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN delivery_address text NOT NULL DEFAULT '';
CREATE INDEX quote_requests_user_id_idx ON public.quote_requests (user_id);
CREATE INDEX quote_requests_email_idx ON public.quote_requests (lower(email));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_profiles TO shiva_app;
COMMIT;
