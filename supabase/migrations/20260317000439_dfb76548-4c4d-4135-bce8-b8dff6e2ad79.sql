
-- Update existing lessons with video URLs
UPDATE public.lessons SET video_url = 'https://youtu.be/zwvXKcg5RZ8', title = 'Aula 1 - Comece Aqui' WHERE id = 'b2000000-0000-0000-0000-000000000001';
UPDATE public.lessons SET video_url = 'https://youtu.be/8xFU32ToCvU', title = 'Aula 2 - Tour no Canva por Fora' WHERE id = 'b2000000-0000-0000-0000-000000000002';
UPDATE public.lessons SET video_url = 'https://youtu.be/dr5v7mO9-Kw', title = 'Aula 3' WHERE id = 'b2000000-0000-0000-0000-000000000003';

-- Insert new lessons (4-15)
INSERT INTO public.lessons (id, course_id, module_id, title, video_url, video_provider, position) VALUES
('b2000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 4', 'https://youtu.be/MjKmej6CgJ0', 'youtube', 4),
('b2000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 5', 'https://youtu.be/xut7qJhVffQ', 'youtube', 5),
('b2000000-0000-0000-0000-000000000006', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 6', 'https://youtu.be/wGNmyzqxWls', 'youtube', 6),
('b2000000-0000-0000-0000-000000000007', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 7', 'https://youtu.be/NFGPhY3snCk', 'youtube', 7),
('b2000000-0000-0000-0000-000000000008', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 8', 'https://youtu.be/k5Ta2FQOhUk', 'youtube', 8),
('b2000000-0000-0000-0000-000000000009', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 9', 'https://youtu.be/mY9TkJyaix8', 'youtube', 9),
('b2000000-0000-0000-0000-000000000010', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 10', 'https://youtu.be/x4ZhdwG1UC0', 'youtube', 10),
('b2000000-0000-0000-0000-000000000011', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 11', 'https://youtu.be/b5ipmOqu5BU', 'youtube', 11),
('b2000000-0000-0000-0000-000000000012', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 12', 'https://youtu.be/VSSdX1YSh0c', 'youtube', 12),
('b2000000-0000-0000-0000-000000000013', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 13', 'https://youtu.be/wKk5E-pU7lw', 'youtube', 13),
('b2000000-0000-0000-0000-000000000014', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 14', 'https://youtu.be/Ihx-VTLoYRI', 'youtube', 14),
('b2000000-0000-0000-0000-000000000015', 'a1000000-0000-0000-0000-000000000002', '398aee0b-b9b2-4e85-8aa2-f1624b758f8d', 'Aula 15', 'https://youtu.be/m5whihhQuEM', 'youtube', 15);

-- Also set module_id on existing lessons that might not have it
UPDATE public.lessons SET module_id = '398aee0b-b9b2-4e85-8aa2-f1624b758f8d' WHERE id IN ('b2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000003') AND module_id IS NULL;
