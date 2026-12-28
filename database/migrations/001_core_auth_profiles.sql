-- 001_core_auth_profiles.sql
-- Core extensions, custom types, updated_at trigger helper, profiles & addresses

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Safe JWT / auth helper compatible with both Supabase auth context and standard Postgres sessions
CREATE OR REPLACE FUNCTION public.d19_current_user_id()
RETURNS UUID AS $$
DECLARE
  raw_sub TEXT;
BEGIN
  raw_sub := COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    NULLIF(current_setting('app.current_user_id', true), '')
  );
  IF raw_sub IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN raw_sub::UUID;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer', 'admin', 'production_staff', 'order_staff')),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles(lower(email));

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper to check staff/admin role strictly from database profile (never trusting user JWT claims alone)
CREATE OR REPLACE FUNCTION public.d19_has_role(allowed_roles TEXT[])
RETURNS BOOLEAN AS $$
DECLARE
  uid UUID;
  user_role TEXT;
BEGIN
  uid := public.d19_current_user_id();
  IF uid IS NULL THEN
    RETURN FALSE;
  END IF;
  SELECT p.role INTO user_role
  FROM public.profiles p
  WHERE p.id = uid AND p.is_active = TRUE;

  RETURN user_role = ANY(allowed_roles);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) >= 7),
  address_line_1 TEXT NOT NULL CHECK (char_length(trim(address_line_1)) >= 3),
  address_line_2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL CHECK (char_length(trim(postal_code)) >= 4),
  country TEXT NOT NULL DEFAULT 'India',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON public.addresses(user_id);

DROP TRIGGER IF EXISTS trg_addresses_updated_at ON public.addresses;
CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
