-- 1. Limpar webhooks bloqueados pelo rate limit para permitir re-processamento via retry
DELETE FROM public.processed_webhooks WHERE status = 'rate_limited';

-- 2. Garantir que a Veronica está desbloqueada (reforço do comando anterior)
UPDATE public.profiles SET status = 'aprovado', active = true WHERE id = '8871dc4c-c838-42a5-a948-1df13cec4f57';
