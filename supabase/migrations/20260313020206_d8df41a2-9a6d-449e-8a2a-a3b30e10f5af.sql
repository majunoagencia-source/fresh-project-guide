
-- Update Canva course with cover image
UPDATE courses 
SET cover_image = '/images/curso-canva.webp',
    description = 'Curso CANVA na Prática - Para Cartonagem e Papelaria'
WHERE id = 'a1000000-0000-0000-0000-000000000002';

-- Add placeholder lessons for Canva course (user will provide details later)
INSERT INTO lessons (id, course_id, title, description, video_url, video_provider, position) VALUES
('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'Bem-vinda ao Curso de Canva', 'Introdução ao curso de Canva na Prática para Cartonagem e Papelaria.', '', 'youtube', 1),
('b2000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000002', 'Conhecendo o Canva', 'Aprenda a criar sua conta e navegar pela plataforma Canva.', '', 'youtube', 2),
('b2000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000002', 'Criando seu primeiro design', 'Como criar designs profissionais para cartonagem e papelaria.', '', 'youtube', 3)
ON CONFLICT (id) DO NOTHING;
