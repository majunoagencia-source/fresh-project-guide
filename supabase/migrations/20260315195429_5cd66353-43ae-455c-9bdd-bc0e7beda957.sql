
-- Delete lessons associated with the wrongly created courses
DELETE FROM public.lessons WHERE course_id IN (
  '9291f011-753b-4373-8d3d-efd7fae6a508',
  'e0f09ee4-4c88-4d0d-9db3-1d1ac2c6b541',
  '3093a661-607d-4c30-a6cd-03d1f99e0b72',
  '5e2c7c1f-0920-45a2-9c2e-eb7ba976aaff',
  'd62dd248-173d-458e-b8d7-87bb7f49e583',
  'b5a41a91-bafb-4f06-822c-322a9eeb34f8',
  'ede6b2e3-515c-4e5e-8d7b-c4bbe90a823f',
  '722fb722-b932-4744-857a-35b93ba77862'
);

-- Delete the wrongly created courses
DELETE FROM public.courses WHERE id IN (
  '9291f011-753b-4373-8d3d-efd7fae6a508',
  'e0f09ee4-4c88-4d0d-9db3-1d1ac2c6b541',
  '3093a661-607d-4c30-a6cd-03d1f99e0b72',
  '5e2c7c1f-0920-45a2-9c2e-eb7ba976aaff',
  'd62dd248-173d-458e-b8d7-87bb7f49e583',
  'b5a41a91-bafb-4f06-822c-322a9eeb34f8',
  'ede6b2e3-515c-4e5e-8d7b-c4bbe90a823f',
  '722fb722-b932-4744-857a-35b93ba77862'
);

-- Insert as modules under "Acesse seus Arquivos"
INSERT INTO public.course_modules (course_id, title, sort_order) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Coleção Devocional Donzelas do Senhor 21 opções', 1),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinha de Promessas para 325 Versículos', 2),
  ('a1000000-0000-0000-0000-000000000001', 'Memóri Kids: Quem sou eu na Bíblia', 3),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinha Devocional Maná Diário - Edição Eventos', 4),
  ('a1000000-0000-0000-0000-000000000001', 'Devocional Conselhos do Senhor para o Papai', 5),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinha "Metade de Mim"', 6),
  ('a1000000-0000-0000-0000-000000000001', 'Caixinhas de Promessas Coleção "Fala Senhor"', 7),
  ('a1000000-0000-0000-0000-000000000001', 'Kit Agenda Cristã c/ Vers. Filha do Rei', 8);
