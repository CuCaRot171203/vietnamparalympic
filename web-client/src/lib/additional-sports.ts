// Public catalog entries remain available while the API awaits the data migration.
// Records returned by the API always take precedence, including their real IDs.
export const ADDITIONAL_PUBLIC_SPORTS = [
  {
    id: "catalog:para-aikido",
    slug: "para-aikido",
    nameVi: "Aikido người khuyết tật",
    nameEn: "Para Aikido",
    icon: "",
    thumbnail: "/back_subjects/ParaAikido.jpg",
    descVi:
      "Khám phá Aikido dành cho người khuyết tật với các bài tập phù hợp, kết nối sự tập trung, thăng bằng và chuyển động.",
    descEn:
      "Explore Aikido for people with disabilities through adapted practice, focus, balance and movement.",
  },
  {
    id: "catalog:taekwondo",
    slug: "taekwondo",
    nameVi: "Taekwondo",
    nameEn: "Para Taekwondo",
    icon: "",
    thumbnail: "/back_subjects/ParaTaekwondo.jpg",
    descVi:
      "Khám phá Taekwondo dành cho người khuyết tật, nơi kỹ thuật và sự tập trung tạo nên bản lĩnh trên sàn đấu.",
    descEn: "Explore Para Taekwondo, where technique and focus build confidence on the mat.",
  },
  {
    id: "catalog:bong-da",
    slug: "bong-da",
    nameVi: "Bóng đá",
    nameEn: "Para Football",
    icon: "",
    thumbnail: "/back_subjects/ParaFootball.jpg",
    descVi:
      "Kết nối cùng đồng đội qua từng đường chuyền và khám phá bóng đá dành cho người khuyết tật.",
    descEn: "Connect with teammates through every pass and explore Para Football.",
  },
  {
    id: "catalog:bong-da-khiem-thi",
    slug: "bong-da-khiem-thi",
    nameVi: "Bóng đá khiếm thị",
    nameEn: "Blind Football",
    icon: "",
    thumbnail: "/back_subjects/BlindFootball.jpg",
    descVi:
      "Cảm nhận đường bóng qua âm thanh và sự phối hợp đồng đội trong bóng đá dành cho người khiếm thị.",
    descEn: "Follow the ball through sound and teamwork in Blind Football.",
  },
  {
    id: "catalog:para-bocce",
    slug: "para-bocce",
    nameVi: "Para Bocce",
    nameEn: "Para Bocce",
    icon: "",
    thumbnail: "/back_subjects/ParaBocce.jpeg",
    descVi:
      "Khám phá Para Bocce qua những đường bóng kết hợp sự tập trung, chiến thuật và độ chính xác.",
    descEn: "Discover Para Bocce through a game of focus, strategy and precision.",
  },
  {
    id: "catalog:para-yoga",
    slug: "para-yoga",
    nameVi: "Para Yoga",
    nameEn: "Para Yoga",
    icon: "",
    thumbnail: "/back_subjects/ParaYoga.jpg",
    descVi: "Khám phá Para Yoga với hơi thở và chuyển động phù hợp với khả năng của mỗi người.",
    descEn: "Explore Para Yoga through breathing and movement adapted to each person's abilities.",
  },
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
