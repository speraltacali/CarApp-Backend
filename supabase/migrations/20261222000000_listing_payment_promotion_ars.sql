ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS payment_type text,
  ADD COLUMN IF NOT EXISTS is_promotion boolean NOT NULL DEFAULT false;

ALTER TABLE public.listings
  ALTER COLUMN currency SET DEFAULT 'ARS';

UPDATE public.listings
SET currency = 'ARS'
WHERE currency IS DISTINCT FROM 'ARS';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'listings_payment_type_check'
      AND conrelid = 'public.listings'::regclass
  ) THEN
    ALTER TABLE public.listings
      ADD CONSTRAINT listings_payment_type_check
      CHECK (payment_type IS NULL OR payment_type IN ('advance', 'cash'));
  END IF;
END
$$;
