
-- Delete existing lesson data linked to old courses
DELETE FROM lesson_progress WHERE lesson_id IN (SELECT id FROM lessons);
DELETE FROM lesson_comments WHERE lesson_id IN (SELECT id FROM lessons);
DELETE FROM lesson_ratings WHERE lesson_id IN (SELECT id FROM lessons);
DELETE FROM lesson_materials WHERE lesson_id IN (SELECT id FROM lessons);
DELETE FROM lessons;
DELETE FROM course_modules;
DELETE FROM enrollments;
DELETE FROM course_favorites;
DELETE FROM courses;

-- Create course: Acesse seus Arquivos
INSERT INTO courses (id, title, description, cover_image, position, published, category)
VALUES (
  'a1000000-0000-0000-0000-000000000001',
  'Acesse seus Arquivos',
  'Todos os arquivos digitais, templates e vídeo aulas para criar seus produtos artesanais com propósito.',
  '/images/acesso-arquivos.webp',
  1,
  true,
  'Arquivos'
);

-- Create course: Curso de Canva (placeholder)
INSERT INTO courses (id, title, description, cover_image, position, published, category)
VALUES (
  'a1000000-0000-0000-0000-000000000002',
  'Curso de Canva',
  'Aprenda a usar o Canva para personalizar seus materiais e criar artes incríveis.',
  null,
  2,
  true,
  'Canva'
);

-- Enroll admin user in both courses
INSERT INTO enrollments (user_id, course_id) VALUES
  ('a9d04d2e-5ca6-47b2-9f33-fa2f9b93af14', 'a1000000-0000-0000-0000-000000000001'),
  ('a9d04d2e-5ca6-47b2-9f33-fa2f9b93af14', 'a1000000-0000-0000-0000-000000000002');

-- Create lessons for "Acesse seus Arquivos"
INSERT INTO lessons (id, course_id, title, description, video_url, video_provider, position) VALUES
(
  'b1000000-0000-0000-0000-000000000001',
  'a1000000-0000-0000-0000-000000000001',
  'Kit Agenda Cristã – Filha do Rei',
  'Agenda Cristã 2026 com Planejamento Financeiro. Delicada e inspiradora, ideal para organização diária com propósito e fé. Inclui arquivo digital completo da agenda, artes da capa, miolo completo, molde da caixa, lista de materiais e caixa personalizada. Bônus: Marca-páginas.',
  '',
  'youtube',
  1
),
(
  'b1000000-0000-0000-0000-000000000002',
  'a1000000-0000-0000-0000-000000000001',
  'Mini Bíblia – Mulher de Provérbios',
  'Uma opção perfeita para lembrancinhas delicadas, cheias de significado e com alto valor percebido. Ideal para o Dia da Mulher, eventos cristãos e presentes personalizados. São 3 kits completos com Capa, Miolo, Guarda, Sacolinha e Pergaminhos.',
  '',
  'youtube',
  2
),
(
  'b1000000-0000-0000-0000-000000000003',
  'a1000000-0000-0000-0000-000000000001',
  'Coleção Florescer',
  'Uma coleção delicada e cheia de significado para criar lembrancinhas criativas. Inclui 4 kits completos com arte do caderno de anotações, 2 opções de miolo, chaveiro e caixinha para presentear. Tamanho final: 19,5 cm x 11,5 cm.',
  'https://youtu.be/Y-m2Nh1eBlM',
  'youtube',
  3
),
(
  'b1000000-0000-0000-0000-000000000004',
  'a1000000-0000-0000-0000-000000000001',
  'Coleção Cerejeira – Caderno de Pregações',
  'Caderno de Pregações Rei dos Reis. Material versátil para capa de Bíblia, devocionais e agendas. Inclui 3 opções de miolo A5, artes completas para capa, contracapa e guarda. Também inclui página especial: Carta do Pai ao Filho.',
  'https://youtu.be/YI8zqk0Eu1E',
  'youtube',
  4
),
(
  'b1000000-0000-0000-0000-000000000005',
  'a1000000-0000-0000-0000-000000000001',
  'Caixinha Devocional – Maná Diário',
  '50 cartões devocionais com frases "Hoje eu escolho…" acompanhadas de versículos bíblicos. Material cristão delicado e inspirador, ideal para kits devocionais, caixinhas presenteáveis e brindes personalizados. Excelente para pronta entrega.',
  'https://youtu.be/xCbMFdeBf-Y',
  'youtube',
  5
),
(
  'b1000000-0000-0000-0000-000000000006',
  'a1000000-0000-0000-0000-000000000001',
  'Caixinha Devocional – Floral Azul',
  '50 cartões devocionais com frases "Hoje eu escolho…" em versão floral azul. Material cristão delicado, feminino e inspirador. Ideal para kits devocionais, caixinhas presenteáveis e brindes personalizados.',
  'https://youtu.be/xCbMFdeBf-Y',
  'youtube',
  6
),
(
  'b1000000-0000-0000-0000-000000000007',
  'a1000000-0000-0000-0000-000000000001',
  'Caixinha Devocional – Rosas Vermelhas',
  '50 cartões devocionais com frases "Hoje eu escolho…" em versão com rosas vermelhas. Material cristão delicado e cheio de significado. Ideal para kits devocionais femininos, presentes românticos e brindes personalizados.',
  '',
  'youtube',
  7
),
(
  'b1000000-0000-0000-0000-000000000008',
  'a1000000-0000-0000-0000-000000000001',
  'Conselhos do Senhor para o Papai',
  '50 cartões cristãos devocionais criados para fortalecer e edificar o coração dos pais. Ideal para presentes devocionais masculinos, Dia dos Pais e lembranças para aniversários.',
  'https://youtu.be/xCbMFdeBf-Y',
  'youtube',
  8
);

-- Add lesson_materials (download links)
INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
('b1000000-0000-0000-0000-000000000001', 'Arquivos do Kit Agenda Cristã (Google Drive)', 'https://drive.google.com/drive/folders/1wnzo8l22kwc008b9wVO4TXwmzl5jXFbh'),
('b1000000-0000-0000-0000-000000000001', 'Editar no Canva', 'https://www.canva.com/design/DAHCo0MBn_s/4T2Cl9qrcbSIuovIh7Ev9A/view?utm_content=DAHCo0MBn_s&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview'),
('b1000000-0000-0000-0000-000000000002', 'Arquivos Mini Bíblia (Google Drive)', 'https://drive.google.com/drive/folders/14KReA3F7AILtpE-CmqpqpmLTKcEGeh4y'),
('b1000000-0000-0000-0000-000000000002', 'Editar no Canva', 'https://www.canva.com/design/DAHAMqCaCL4/c-PV5htxNBHFzJk1v6UrbA/view?utm_content=DAHAMqCaCL4&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview'),
('b1000000-0000-0000-0000-000000000003', 'Arquivos Coleção Florescer (Google Drive)', 'https://drive.google.com/drive/folders/1mF6Ss6mXjEXM_LvxWDPR9zgsFFLj5ujY'),
('b1000000-0000-0000-0000-000000000004', 'Arquivos Coleção Cerejeira (Google Drive)', 'https://drive.google.com/drive/folders/1e6afm06DkHd-CDKY3XNK8syJmSBD2frF'),
('b1000000-0000-0000-0000-000000000005', 'Arquivos Maná Diário (Google Drive)', 'https://drive.google.com/drive/folders/1scXLRE7KQ591X9FASLY8EimggDFI9kUl'),
('b1000000-0000-0000-0000-000000000005', 'Editar no Canva', 'https://www.canva.com/design/DAGmO4N8DDM/preYLTPLQD8NU_pxJs8MHA/view?utm_content=DAGmO4N8DDM&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview'),
('b1000000-0000-0000-0000-000000000006', 'Arquivos Floral Azul (Google Drive)', 'https://drive.google.com/drive/folders/1KIizrXnswx1Lf04DJox5-KoEtb8ImBK_'),
('b1000000-0000-0000-0000-000000000007', 'Arquivos Rosas Vermelhas (Google Drive)', 'https://drive.google.com/drive/folders/14R3e69nunuhxwa7EJY4sW7py5VnniXue'),
('b1000000-0000-0000-0000-000000000008', 'Arquivos Conselhos Papai (Google Drive)', 'https://drive.google.com/drive/folders/1QUm0ADJHovigLQ4LkYm4u8IauaikGR8M');

-- Add extra video lessons for courses with multiple videos
-- Cerejeira has 2 videos - add second as a separate lesson
INSERT INTO lessons (id, course_id, title, description, video_url, video_provider, position) VALUES
(
  'b1000000-0000-0000-0000-000000000009',
  'a1000000-0000-0000-0000-000000000001',
  'Coleção Cerejeira – Encadernação do Caderno',
  'Vídeo aula ensinando a encadernação do caderno da Coleção Cerejeira.',
  'https://youtu.be/TptIpaU9Oy0',
  'youtube',
  5
);

-- Maná Diário second video
INSERT INTO lessons (id, course_id, title, description, video_url, video_provider, position) VALUES
(
  'b1000000-0000-0000-0000-000000000010',
  'a1000000-0000-0000-0000-000000000001',
  'Maná Diário – Montagem dos Cartões',
  'Vídeo aula ensinando a montagem dos cartões do Maná Diário.',
  'https://youtu.be/kyGL2E413B0',
  'youtube',
  6
);

-- Conselhos Papai second video
INSERT INTO lessons (id, course_id, title, description, video_url, video_provider, position) VALUES
(
  'b1000000-0000-0000-0000-000000000011',
  'a1000000-0000-0000-0000-000000000001',
  'Conselhos do Papai – Montagem dos Cartões',
  'Vídeo aula ensinando a montagem dos cartões dos Conselhos do Papai.',
  'https://youtu.be/kyGL2E413B0',
  'youtube',
  9
);

-- Fix positions to be sequential
UPDATE lessons SET position = 1 WHERE id = 'b1000000-0000-0000-0000-000000000001';
UPDATE lessons SET position = 2 WHERE id = 'b1000000-0000-0000-0000-000000000002';
UPDATE lessons SET position = 3 WHERE id = 'b1000000-0000-0000-0000-000000000003';
UPDATE lessons SET position = 4 WHERE id = 'b1000000-0000-0000-0000-000000000004';
UPDATE lessons SET position = 5 WHERE id = 'b1000000-0000-0000-0000-000000000009';
UPDATE lessons SET position = 6 WHERE id = 'b1000000-0000-0000-0000-000000000005';
UPDATE lessons SET position = 7 WHERE id = 'b1000000-0000-0000-0000-000000000010';
UPDATE lessons SET position = 8 WHERE id = 'b1000000-0000-0000-0000-000000000006';
UPDATE lessons SET position = 9 WHERE id = 'b1000000-0000-0000-0000-000000000007';
UPDATE lessons SET position = 10 WHERE id = 'b1000000-0000-0000-0000-000000000008';
UPDATE lessons SET position = 11 WHERE id = 'b1000000-0000-0000-0000-000000000011';

-- Add admin insert policy for lesson_materials
CREATE POLICY "Admin can manage materials" ON lesson_materials FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));
