UPDATE public.listings
SET deleted_previous_status = status::text,
    status = 'deleted'
WHERE deleted_at IS NOT NULL
  AND status::text <> 'deleted';

UPDATE public.listings
SET deleted_previous_status = 'draft'
WHERE deleted_at IS NOT NULL
  AND status::text = 'deleted'
  AND deleted_previous_status IS NULL;
