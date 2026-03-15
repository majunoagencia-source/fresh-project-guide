
-- Convert standalone lessons to modules
INSERT INTO public.course_modules (course_id, title, sort_order) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Kit Agenda Cristã – Filha do Rei', 9),
  ('a1000000-0000-0000-0000-000000000001', 'Mini Bíblia – Mulher de Provérbios', 10),
  ('a1000000-0000-0000-0000-000000000001', 'Coleção Florescer', 11),
  ('a1000000-0000-0000-0000-000000000001', 'Coleção Amor de Mãe', 12),
  ('a1000000-0000-0000-0000-000000000001', 'Coleção Cerejeira – Caderno de Pregações', 13),
  ('a1000000-0000-0000-0000-000000000001', 'Coleção Florescer (Dia da Mulher)', 14),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinha Devocional – Maná Diário', 15),
  ('a1000000-0000-0000-0000-000000000001', 'Maná Diário – Montagem dos Cartões', 16),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinha Devocional – Floral Azul', 17),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinha Devocional – Rosas Vermelhas', 18),
  ('a1000000-0000-0000-0000-000000000001', 'Conselhos do Senhor para o Papai', 19),
  ('a1000000-0000-0000-0000-000000000001', 'Conselhos do Papai – Montagem dos Cartões', 20);

-- Delete the old standalone lessons
DELETE FROM public.lessons WHERE id IN (
  'b1000000-0000-0000-0000-000000000001',
  'b1000000-0000-0000-0000-000000000002',
  'b1000000-0000-0000-0000-000000000003',
  '934b889d-0120-48b3-a0a0-9411d4151957',
  'b1000000-0000-0000-0000-000000000004',
  'b1000000-0000-0000-0000-000000000009',
  'b1000000-0000-0000-0000-000000000005',
  'b1000000-0000-0000-0000-000000000010',
  'b1000000-0000-0000-0000-000000000006',
  'b1000000-0000-0000-0000-000000000007',
  'b1000000-0000-0000-0000-000000000008',
  'b1000000-0000-0000-0000-000000000011'
);
