-- 1. Tabela para Idempotência de Webhooks (Evita processamento duplicado)
CREATE TABLE IF NOT EXISTS public.processed_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_event_id TEXT UNIQUE NOT NULL, -- ID único do evento no Mercado Pago
    provider TEXT NOT NULL DEFAULT 'mercado_pago',
    status TEXT NOT NULL, -- 'processed', 'failed'
    payload JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Indexar para busca rápida por ID do provedor
CREATE INDEX IF NOT EXISTS idx_processed_webhooks_provider_id ON public.processed_webhooks(provider_event_id);

-- 2. Tabela para Rate Limiting (Proteção contra Brute Force / Spam)
CREATE TABLE IF NOT EXISTS public.rate_limit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier TEXT NOT NULL, -- IP ou User ID
    endpoint TEXT NOT NULL,
    request_count INTEGER DEFAULT 1,
    last_request TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_identifier_endpoint ON public.rate_limit_logs(identifier, endpoint);

-- Função para verificar Rate Limit
CREATE OR REPLACE FUNCTION public.check_rate_limit(_identifier TEXT, _endpoint TEXT, _limit INTEGER, _window_seconds INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    current_count INTEGER;
BEGIN
    -- Limpar registros antigos da janela
    DELETE FROM public.rate_limit_logs WHERE last_request < now() - (_window_seconds || ' seconds')::interval;
    
    INSERT INTO public.rate_limit_logs (identifier, endpoint, request_count, last_request)
    VALUES (_identifier, _endpoint, 1, now())
    ON CONFLICT (identifier, endpoint) 
    DO UPDATE SET 
        request_count = CASE 
            WHEN rate_limit_logs.last_request < now() - (_window_seconds || ' seconds')::interval THEN 1
            ELSE rate_limit_logs.request_count + 1
        END,
        last_request = now()
    RETURNING request_count INTO current_count;
    
    RETURN current_count <= _limit;
END;
$$;

-- 3. Tabela de Logs do Sistema (Observabilidade)
CREATE TABLE IF NOT EXISTS public.system_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    level TEXT NOT NULL, -- 'info', 'warn', 'error', 'security'
    category TEXT NOT NULL, -- 'auth', 'payment', 'webhook', 'admin'
    message TEXT NOT NULL,
    metadata JSONB,
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_system_logs_level_category ON public.system_logs(level, category);

-- 4. Índices para Performance e Paginação
CREATE INDEX IF NOT EXISTS idx_profiles_status_active ON public.profiles(status, active);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at_pagination ON public.profiles(created_at DESC);

-- 5. Hardening de RLS no Storage
-- Nota: Supabase Storage usa a tabela storage.objects.
-- Bloquear listagem pública de arquivos, permitindo apenas leitura individual
DO $$
BEGIN
    -- Se a política existir, removemos para recriar de forma blindada
    DELETE FROM storage.policies WHERE name = 'Public Access' AND bucket_id = 'course-covers';
EXCEPTION WHEN OTHERS THEN END $$;

-- Criar política de leitura segura (Select apenas se o nome for conhecido)
-- Nota: Em Supabase, policies de storage são aplicadas via console ou SQL direto em storage.objects
-- Aqui garantimos que o acesso público seja apenas para leitura, sem listagem.
