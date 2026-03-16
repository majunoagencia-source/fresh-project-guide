
-- Materials catalog per user
CREATE TABLE public.calculator_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity_bought numeric NOT NULL DEFAULT 1,
  price_paid numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'unidade',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.calculator_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own materials" ON public.calculator_materials
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Projects / pieces
CREATE TABLE public.calculator_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  client_name text,
  time_minutes numeric NOT NULL DEFAULT 0,
  other_costs numeric NOT NULL DEFAULT 0,
  profit_margin numeric NOT NULL DEFAULT 30,
  hourly_rate numeric NOT NULL DEFAULT 0,
  total_material_cost numeric NOT NULL DEFAULT 0,
  total_labor_cost numeric NOT NULL DEFAULT 0,
  total_cost numeric NOT NULL DEFAULT 0,
  suggested_price numeric NOT NULL DEFAULT 0,
  profit numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.calculator_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own projects" ON public.calculator_projects
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Materials used in a project
CREATE TABLE public.calculator_project_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.calculator_projects(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.calculator_materials(id) ON DELETE CASCADE,
  quantity_used numeric NOT NULL DEFAULT 1
);

ALTER TABLE public.calculator_project_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own project materials" ON public.calculator_project_materials
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.calculator_projects WHERE id = project_id AND user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.calculator_projects WHERE id = project_id AND user_id = auth.uid()));

-- Hourly rate config per user
CREATE TABLE public.calculator_hourly_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  desired_salary numeric DEFAULT 0,
  hours_per_day numeric DEFAULT 8,
  days_per_week numeric DEFAULT 5,
  weeks_per_month numeric DEFAULT 4,
  manual_rate numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.calculator_hourly_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own hourly config" ON public.calculator_hourly_config
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
