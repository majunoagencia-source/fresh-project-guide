-- Enhance processed_webhooks table for resilience
ALTER TABLE public.processed_webhooks 
ADD COLUMN IF NOT EXISTS attempts INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_error TEXT,
ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS headers JSONB,
ADD COLUMN IF NOT EXISTS request_id TEXT;

-- Update existing records status if needed (optional, depends on current data)
-- UPDATE public.processed_webhooks SET status = 'processed' WHERE status = 'completed';

-- Add index for the recovery processor
CREATE INDEX IF NOT EXISTS idx_processed_webhooks_retry ON public.processed_webhooks (status, next_retry_at) 
WHERE status IN ('failed', 'retrying', 'pending');

-- Create a view for the operational dashboard
CREATE OR REPLACE VIEW public.webhook_operations_summary AS
SELECT 
  status,
  COUNT(*) as total_count,
  MIN(created_at) as oldest_event,
  MAX(created_at) as newest_event,
  AVG(attempts) as avg_attempts
FROM public.processed_webhooks
GROUP BY status;

-- Add a column to profiles to track manual overrides or status notes if not exists
-- (Already seems to have enough columns based on previous logs)
