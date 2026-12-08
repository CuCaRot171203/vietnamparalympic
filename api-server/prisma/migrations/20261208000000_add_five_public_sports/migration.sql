-- Add the five public sports without changing existing records or editorial content.
INSERT INTO "Sport" (
  "id", "nameVi", "nameEn", "slug", "icon", "thumbnail",
  "descVi", "descEn", "detailDescVi", "detailDescEn", "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid()::text, sport."nameVi", sport."nameEn", sport."slug",
  sport."icon", sport."thumbnail", sport."descVi", sport."descEn",
  '', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  ('Taekwondo', 'Para Taekwondo', 'taekwondo', '', '/back_subjects/ParaTaekwondo.jpg', 'Khám phá Taekwondo dành cho người khuyết tật, nơi kỹ thuật và sự tập trung tạo nên bản lĩnh trên sàn đấu.', 'Explore Para Taekwondo, where technique and focus build confidence on the mat.'),
  ('Bóng đá', 'Para Football', 'bong-da', '', '/back_subjects/ParaFootball.jpg', 'Kết nối cùng đồng đội qua từng đường chuyền và khám phá bóng đá dành cho người khuyết tật.', 'Connect with teammates through every pass and explore Para Football.'),
  ('Bóng đá khiếm thị', 'Blind Football', 'bong-da-khiem-thi', '', '/back_subjects/BlindFootball.jpg', 'Cảm nhận đường bóng qua âm thanh và sự phối hợp đồng đội trong bóng đá dành cho người khiếm thị.', 'Follow the ball through sound and teamwork in Blind Football.'),
  ('Para Bocce', 'Para Bocce', 'para-bocce', '', '/back_subjects/ParaBocce.jpeg', 'Khám phá Para Bocce qua những đường bóng kết hợp sự tập trung, chiến thuật và độ chính xác.', 'Discover Para Bocce through a game of focus, strategy and precision.'),
  ('Para Yoga', 'Para Yoga', 'para-yoga', '', '/back_subjects/ParaYoga.jpg', 'Khám phá Para Yoga với hơi thở và chuyển động phù hợp với khả năng của mỗi người.', 'Explore Para Yoga through breathing and movement adapted to each person''s abilities.')
) AS sport("nameVi", "nameEn", "slug", "icon", "thumbnail", "descVi", "descEn")
ON CONFLICT ("slug") DO NOTHING;
