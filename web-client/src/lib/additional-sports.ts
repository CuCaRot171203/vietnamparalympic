// Public catalog entries remain available while the API awaits the data migration.
// Records returned by the API always take precedence, including their real IDs.
export const ADDITIONAL_PUBLIC_SPORTS = [
  {
    id: "catalog:recsports",
    slug: "recsports",
    nameVi: "Recsports",
    nameEn: "Recsports",
    icon: "",
    thumbnail: "/back_subjects/recsports.jpg",
    descVi: "Khám phá môn Recsports cùng cộng đồng Vietnam ParaSports.",
    descEn: "Explore Recsports with the Vietnam ParaSports community.",
  },
  {
    id: "catalog:khieu-vu-khiem-thi",
    slug: "khieu-vu-khiem-thi",
    nameVi: "Khiêu vũ khiếm thị",
    nameEn: "Dance for people with visual impairments",
    icon: "/subjects/khieu_vu.png",
    thumbnail: "/back_subjects/khieu_vu_khiem_thi.png",
    descVi: "Khiêu vũ dành cho người khiếm thị.",
    descEn: "Dance for people with visual impairments.",
  },
];

export function withAdditionalSports<T extends { slug: string }>(sports: readonly T[]) {
  const slugs = new Set(sports.map((sport) => sport.slug));
  return [...sports, ...ADDITIONAL_PUBLIC_SPORTS.filter((sport) => !slugs.has(sport.slug))];
}
