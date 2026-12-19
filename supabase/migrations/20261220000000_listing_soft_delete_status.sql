ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_previous_status text;

DO $$
DECLARE
  status_type_kind "char";
  status_schema text;
  status_type_name text;
BEGIN
  SELECT t.typtype, n.nspname, t.typname
  INTO status_type_kind, status_schema, status_type_name
  FROM pg_attribute AS a
  JOIN pg_type AS t ON t.oid = a.atttypid
  JOIN pg_namespace AS n ON n.oid = t.typnamespace
  WHERE a.attrelid = 'public.listings'::regclass
    AND a.attname = 'status'
    AND NOT a.attisdropped;

  IF status_type_kind = 'e' THEN
    EXECUTE format(
      'ALTER TYPE %I.%I ADD VALUE IF NOT EXISTS %L',
      status_schema,
      status_type_name,
      'deleted'
    );
  ELSE
    ALTER TABLE public.listings
      DROP CONSTRAINT IF EXISTS listings_status_check;

    ALTER TABLE public.listings
      ADD CONSTRAINT listings_status_check
      CHECK (status IN ('draft', 'published', 'sold', 'deleted'));
  END IF;
END
$$;
