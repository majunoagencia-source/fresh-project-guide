
-- Insert courses based on existing product pages
INSERT INTO public.courses (title, description, category, position) VALUES
('Kit Agenda Cristã', 'Kit completo com agenda cristã personalizada para organizar sua rotina com propósito.', 'Kits', 1),
('Kit Mini Bíblia', 'Kit especial com mini bíblia artesanal feita com carinho e propósito.', 'Kits', 2),
('Coleção Florescer', 'Coleção completa para florescer na arte do papel e criatividade.', 'Coleções', 3),
('Coleção Cerejeira', 'Coleção inspirada na beleza da cerejeira com técnicas exclusivas.', 'Coleções', 4),
('Caixinha Maná Diário', 'Aprenda a criar caixinhas de maná diário com acabamento profissional.', 'Caixinhas', 5),
('Caixinha Floral Azul', 'Tutorial completo da caixinha floral azul com passo a passo detalhado.', 'Caixinhas', 6),
('Caixinha Rosas Vermelhas', 'Crie lindas caixinhas com rosas vermelhas artesanais.', 'Caixinhas', 7),
('Conselhos do Papai', 'Projeto especial de conselhos do papai com técnicas de encadernação.', 'Projetos', 8);

-- Insert modules for each course (generic starter modules)
INSERT INTO public.course_modules (course_id, title, sort_order)
SELECT c.id, m.title, m.sort_order
FROM public.courses c
CROSS JOIN (
  VALUES 
    ('Introdução', 1),
    ('Material Necessário', 2),
    ('Passo a Passo', 3),
    ('Finalização e Acabamento', 4)
) AS m(title, sort_order);
