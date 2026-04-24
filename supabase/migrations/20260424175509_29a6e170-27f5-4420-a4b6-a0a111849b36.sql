-- Create the lead_form_responses table
CREATE TABLE public.lead_form_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    ja_comprou TEXT,
    fase_atual TEXT,
    motivo_nao_comprou TEXT,
    maior_trava TEXT,
    interesse_mes TEXT,
    com_passo_a_passo_comecaria TEXT,
    gostaria_aprender TEXT,
    equipamentos TEXT,
    conteudo_ajudaria TEXT,
    quer_mimo_whatsapp TEXT
);

-- Enable RLS
ALTER TABLE public.lead_form_responses ENABLE ROW LEVEL SECURITY;

-- Allow public to insert responses
CREATE POLICY "Enable public inserts" ON public.lead_form_responses 
FOR INSERT WITH CHECK (true);

-- Allow authenticated users to view responses
CREATE POLICY "Enable read access for authenticated users" ON public.lead_form_responses 
FOR SELECT USING (auth.role() = 'authenticated');

-- Allow authenticated users to delete responses
CREATE POLICY "Enable delete access for authenticated users" ON public.lead_form_responses 
FOR DELETE USING (auth.role() = 'authenticated');
