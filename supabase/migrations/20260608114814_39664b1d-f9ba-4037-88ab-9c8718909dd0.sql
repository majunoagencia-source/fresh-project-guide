
-- 1) Remover duplicatas, mantendo a linha mais antiga por payment_id
DELETE FROM public.subscription_renewals sr
USING (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY payment_id ORDER BY created_at) AS rn
    FROM public.subscription_renewals
    WHERE payment_id IS NOT NULL
  ) t WHERE rn > 1
) dups
WHERE sr.id = dups.id;

-- 2) UNIQUE para impedir reinserções por duplicatas de webhook
CREATE UNIQUE INDEX IF NOT EXISTS subscription_renewals_payment_id_uniq
  ON public.subscription_renewals(payment_id)
  WHERE payment_id IS NOT NULL;
