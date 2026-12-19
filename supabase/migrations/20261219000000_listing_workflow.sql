ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS inventory_status text NOT NULL DEFAULT 'available';

UPDATE public.listings
SET inventory_status = 'sold',
    status = 'draft'
WHERE status::text = 'sold'
  AND inventory_status = 'available';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'listings_inventory_status_check'
      AND conrelid = 'public.listings'::regclass
  ) THEN
    ALTER TABLE public.listings
      ADD CONSTRAINT listings_inventory_status_check
      CHECK (inventory_status IN ('available', 'sold', 'out_of_stock'));
  END IF;
END
$$;
