
DO $$
DECLARE
  course_id_val uuid := 'a1000000-0000-0000-0000-000000000001';
  lesson_id uuid;
BEGIN
  -- ============================================
  -- Module: Caixinha Devocional – Maná Diário (a6985dcc)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Passo a passo da caixinha',
    'Um material cristão delicado e inspirador, ideal para criar produtos com propósito e significado. O arquivo contém 50 cartões devocionais com frases "Hoje eu escolho…" acompanhadas de versículos bíblicos fortes, pensados para tocar e edificar vidas. Ideal para kits devocionais, caixinhas presenteáveis e brindes personalizados com propósito. Também é um excelente produto para pronta entrega — vende o ano inteiro e encanta qualquer cliente.',
    'https://youtu.be/xCbMFdeBf-Y', 'youtube',
    'a6985dcc-115f-4dcc-80ee-44a4cf9fb00f', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos', 'https://drive.google.com/drive/folders/1scXLRE7KQ591X9FASLY8EimggDFI9kUl'),
    (lesson_id, 'Editar no Canva', 'https://www.canva.com/design/DAGmO4N8DDM/preYLTPLQD8NU_pxJs8MHA/view?utm_content=DAGmO4N8DDM&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview');

  -- ============================================
  -- Module: Maná Diário – Montagem dos Cartões (ca46d396)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Montagem dos cartões',
    'Vídeo aula mostrando o passo a passo da montagem dos cartões devocionais do Maná Diário.',
    'https://youtu.be/kyGL2E413B0', 'youtube',
    'ca46d396-e7bd-44bc-a13b-9306234d145b', course_id_val, 0
  );

  -- ============================================
  -- Module: Mini Bíblia – Mulher de Provérbios (f0947cea)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Mini Bíblia – Mulher de Provérbios',
    'Uma opção perfeita para lembrancinhas delicadas, cheias de significado e com alto valor percebido. Ideal para o Dia da Mulher, eventos cristãos, lembrancinhas de igreja e presentes personalizados. São 3 kits completos contendo: Capa, Miolo, Guarda, Sacolinha e Pergaminhos. Antes de iniciar a montagem, leia atentamente as instruções da ficha técnica do material. Este kit não possui vídeo aula de montagem.',
    '', 'youtube',
    'f0947cea-c115-47f3-adaf-8bfa19380672', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos do kit', 'https://drive.google.com/drive/folders/14KReA3F7AILtpE-CmqpqpmLTKcEGeh4y'),
    (lesson_id, 'Editar no Canva', 'https://www.canva.com/design/DAHAMqCaCL4/c-PV5htxNBHFzJk1v6UrbA/view?utm_content=DAHAMqCaCL4&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview');

  -- ============================================
  -- Module: Caixinha Devocional – Floral Azul (e53eb311)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Passo a passo da caixinha',
    'Um material cristão delicado, feminino e inspirador. O arquivo contém 50 cartões devocionais com frases "Hoje eu escolho…" acompanhadas de versículos bíblicos impactantes, em uma versão floral azul perfeita para presentear e encantar. Ideal para kits devocionais, caixinhas presenteáveis e brindes personalizados com propósito. Também é um excelente produto para pronta entrega — vende o ano inteiro e combina com diversas ocasiões especiais.',
    'https://youtu.be/xCbMFdeBf-Y', 'youtube',
    'e53eb311-d989-4fe7-a9c9-8f3a0bf5ffbd', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos', 'https://drive.google.com/drive/folders/1KIizrXnswx1Lf04DJox5-KoEtb8ImBK_');

  -- ============================================
  -- Module: Caixinha Devocional – Rosas Vermelhas (6fb08e09)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Caixinha Devocional – Rosas Vermelhas',
    'Um material cristão delicado, amável e cheio de significado. O arquivo contém 50 cartões devocionais com frases "Hoje eu escolho…" acompanhadas de versículos bíblicos impactantes, em uma versão com rosas vermelhas, perfeita para encantar clientes que buscam algo especial e marcante. Ideal para kits devocionais femininos, presentes românticos e brindes personalizados com propósito. Também é um excelente produto para pronta entrega — vende o ano inteiro. Vídeo aula: Em breve.',
    '', 'youtube',
    '6fb08e09-5595-44a7-9dcd-5700db1d0972', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos', 'https://drive.google.com/drive/folders/14R3e69nunuhxwa7EJY4sW7py5VnniXue');

  -- ============================================
  -- Module: Conselhos do Senhor para o Papai (5951f81a)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Passo a passo da caixinha',
    'Um material cristão especial, criado para fortalecer, orientar e edificar o coração dos pais com mensagens inspiradoras e versículos poderosos. O arquivo contém 50 cartões cristãos devocionais, cada um com uma mensagem inspiradora e um versículo bíblico. Ideal para pais de família, presentes devocionais masculinos, kits para o Dia dos Pais e lembranças para aniversários e datas especiais. Também é um excelente produto para pronta entrega — pode ser vendido o ano todo.',
    'https://youtu.be/xCbMFdeBf-Y', 'youtube',
    '5951f81a-d225-4684-86aa-361a317d1e56', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos', 'https://drive.google.com/drive/folders/1QUm0ADJHovigLQ4LkYm4u8IauaikGR8M');

  -- ============================================
  -- Module: Conselhos do Papai – Montagem dos Cartões (75620520)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Montagem dos cartões',
    'Vídeo aula mostrando o passo a passo da montagem dos cartões devocionais dos Conselhos do Senhor para o Papai.',
    'https://youtu.be/kyGL2E413B0', 'youtube',
    '75620520-8baf-4738-b161-d3d6965566c7', course_id_val, 0
  );

  -- ============================================
  -- Module: Coleção Cerejeira – Caderno de Pregações (8f0d1bfe)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Como usar o arquivo',
    'Caderno de Pregações – Rei dos Reis. Um material versátil que também pode ser utilizado como capa de Bíblia, devocionais e agendas. Pensado especialmente para artesãs que desejam produzir um material cristão masculino, elegante e com alto valor percebido. Perfeito para pastores, líderes, pregadores e também para quem está iniciando no ministério. Inclui 3 opções de miolo A5 prontas para impressão, artes para Capa, Contracapa e Guarda, organização interna com versículo, tema da pregação e espaço para esboço da mensagem. Também inclui uma página especial: Carta do Pai ao Filho.',
    'https://youtu.be/YI8zqk0Eu1E', 'youtube',
    '8f0d1bfe-7b6c-4b1b-af69-dfab9aa8bfca', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos da coleção', 'https://drive.google.com/drive/folders/1e6afm06DkHd-CDKY3XNK8syJmSBD2frF');

  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Encadernação do caderno',
    'Vídeo aula ensinando a encadernação do Caderno de Pregações – Rei dos Reis.',
    'https://youtu.be/TptIpaU9Oy0', 'youtube',
    '8f0d1bfe-7b6c-4b1b-af69-dfab9aa8bfca', course_id_val, 1
  );

  -- ============================================
  -- Module: Coleção Florescer (ca9ecec9)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Montagem do Caderno – Coleção Florescer',
    'Uma coleção delicada e cheia de significado, ideal para criar lembrancinhas criativas e produtos personalizados com alto valor percebido. Arquivo digital 100% pronto para imprimir (não editável). São 4 kits completos, cada um com artes diferentes. Cada kit inclui: Arte do caderno de anotações, 2 opções de miolo, Chaveiro e Caixinha para presentear. Tamanho final do caderno: 19,5 cm x 11,5 cm.',
    'https://youtu.be/Y-m2Nh1eBlM', 'youtube',
    'ca9ecec9-a329-4fc5-8dc5-a42d2fc57782', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos da coleção', 'https://drive.google.com/drive/folders/1mF6Ss6mXjEXM_LvxWDPR9zgsFFLj5ujY');

  -- ============================================
  -- Module: Coleção Florescer (Dia da Mulher) (ff7acdf9)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Montagem do Caderno – Edição Dia da Mulher',
    'Versão especial da Coleção Florescer para o Dia da Mulher. Arquivo digital 100% pronto para imprimir. 4 kits completos com artes diferentes incluindo caderno de anotações, 2 opções de miolo, chaveiro e caixinha para presentear. Tamanho final: 19,5 cm x 11,5 cm. Aula da montagem da caixinha será liberada em breve.',
    'https://youtu.be/Y-m2Nh1eBlM', 'youtube',
    'ff7acdf9-aed2-4a6a-8345-fbd2c33fee36', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos da coleção', 'https://drive.google.com/drive/folders/1mF6Ss6mXjEXM_LvxWDPR9zgsFFLj5ujY');

  -- ============================================
  -- Module: Kit Agenda Cristã c/ Vers. Filha do Rei (fbf24b7d)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Kit Agenda Cristã – Filha do Rei',
    'Agenda Cristã 2026 com Planejamento Financeiro. Delicada e inspiradora, ideal para organização diária com propósito e fé. Detalhes: Agenda datada – Ano 2026, 1 versículo bíblico por página, planejamento diário com horários de 30 em 30 minutos, planejamento financeiro mês a mês. Kit inclui: Arquivo digital completo da agenda, artes da capa, miolo completo, molde da caixa, lista de materiais, caixa personalizada e bônus: marca-páginas. Vídeo aula de montagem da caixinha em breve.',
    '', 'youtube',
    'fbf24b7d-1ab9-44f8-8c26-bef514e448d3', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos do kit', 'https://drive.google.com/drive/folders/1wnzo8l22kwc008b9wVO4TXwmzl5jXFbh'),
    (lesson_id, 'Editar no Canva', 'https://www.canva.com/design/DAHCo0MBn_s/4T2Cl9qrcbSIuovIh7Ev9A/view?utm_content=DAHCo0MBn_s&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview');

  -- ============================================
  -- Module: Kit Agenda Cristã – Filha do Rei (99212f66) - same content
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Kit Agenda Cristã – Filha do Rei',
    'Agenda Cristã 2026 com Planejamento Financeiro. Kit completo incluindo arquivo digital, artes da capa, miolo, molde da caixa, lista de materiais, caixa personalizada e bônus: marca-páginas.',
    '', 'youtube',
    '99212f66-5798-482e-90bc-c905e444630b', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos do kit', 'https://drive.google.com/drive/folders/1wnzo8l22kwc008b9wVO4TXwmzl5jXFbh'),
    (lesson_id, 'Editar no Canva', 'https://www.canva.com/design/DAHCo0MBn_s/4T2Cl9qrcbSIuovIh7Ev9A/view?utm_content=DAHCo0MBn_s&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview');

  -- ============================================
  -- Module: Devocional Conselhos do Senhor para o Papai (92b499f9)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Conselhos do Senhor para o Papai',
    'Material cristão especial para fortalecer e edificar o coração dos pais. 50 cartões devocionais com mensagens inspiradoras e versículos bíblicos.',
    'https://youtu.be/xCbMFdeBf-Y', 'youtube',
    '92b499f9-8388-4fdd-8082-4ad0a208a3d3', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos', 'https://drive.google.com/drive/folders/1QUm0ADJHovigLQ4LkYm4u8IauaikGR8M');

  -- ============================================
  -- Module: Caixinha Devocional Maná Diário - Edição Eventos (e41647cc)
  -- ============================================
  INSERT INTO lessons (title, description, video_url, video_provider, module_id, course_id, position)
  VALUES (
    'Caixinha Devocional – Edição Eventos',
    'Versão especial do Maná Diário para eventos. Material com 50 cartões devocionais com frases inspiradoras e versículos bíblicos, ideal para kits devocionais e brindes em eventos cristãos.',
    'https://youtu.be/xCbMFdeBf-Y', 'youtube',
    'e41647cc-4359-4b2a-af37-44720115fbce', course_id_val, 0
  ) RETURNING id INTO lesson_id;

  INSERT INTO lesson_materials (lesson_id, file_name, file_url) VALUES
    (lesson_id, 'Baixar arquivos', 'https://drive.google.com/drive/folders/1scXLRE7KQ591X9FASLY8EimggDFI9kUl');

END;
$$;
