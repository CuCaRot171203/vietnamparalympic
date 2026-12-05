-- Insert only the two new sports; preserve existing records and editorial content.
INSERT INTO "Sport" (
  "id", "nameVi", "nameEn", "slug", "icon", "thumbnail",
  "descVi", "descEn", "detailDescVi", "detailDescEn", "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid()::text, sport."nameVi", sport."nameEn", sport."slug",
  sport."icon", sport."thumbnail", sport."descVi", sport."descEn",
  '', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  (
    'Recsports', 'Recsports', 'recsports', '',
    '/back_subjects/recsports.jpg',
    'Khám phá môn Recsports cùng cộng đồng Vietnam ParaSports.',
    'Explore Recsports with the Vietnam ParaSports community.'
  ),
  (
    'Khiêu vũ khiếm thị', 'Dance for people with visual impairments',
    'khieu-vu-khiem-thi', '/subjects/khieu_vu.png',
    '/back_subjects/khieu_vu_khiem_thi.png',
    'Khiêu vũ dành cho người khiếm thị.',
    'Dance for people with visual impairments.'
  )
) AS sport("nameVi", "nameEn", "slug", "icon", "thumbnail", "descVi", "descEn")
ON CONFLICT ("slug") DO NOTHING;
