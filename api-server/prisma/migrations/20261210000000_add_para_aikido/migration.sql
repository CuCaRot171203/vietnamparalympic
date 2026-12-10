-- Add Para Aikido while preserving existing editorial content.
INSERT INTO "Sport" (
  "id", "nameVi", "nameEn", "slug", "icon", "thumbnail",
  "descVi", "descEn", "detailDescVi", "detailDescEn", "createdAt", "updatedAt"
)
VALUES (
  gen_random_uuid()::text,
  'Aikido người khuyết tật', 'Para Aikido', 'para-aikido', '',
  '/back_subjects/ParaAikido.jpg',
  'Khám phá Aikido dành cho người khuyết tật với các bài tập phù hợp, kết nối sự tập trung, thăng bằng và chuyển động.',
  'Explore Aikido for people with disabilities through adapted practice, focus, balance and movement.',
  '', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
)
ON CONFLICT ("slug") DO NOTHING;
