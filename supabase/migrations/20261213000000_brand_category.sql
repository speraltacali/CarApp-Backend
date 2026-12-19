ALTER TABLE public.brands
  ADD COLUMN IF NOT EXISTS category_id uuid
  REFERENCES public.categories(id);

CREATE INDEX IF NOT EXISTS brands_category_id_idx
  ON public.brands(category_id);

UPDATE public.brands AS brand
SET category_id = category.id
FROM public.categories AS category
WHERE brand.category_id IS NULL
  AND lower(trim(category.name)) = 'auto';
