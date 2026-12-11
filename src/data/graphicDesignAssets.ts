/**
 * Independent image asset manifest for the 10-card Graphic Design Carousel.
 *
 * Replacing any temporary mock image later only requires updating the target
 * slot's URL string here (or swapping the file at that path) — no changes to
 * the carousel component are needed.
 */
export const GRAPHIC_DESIGN_ASSET_SLOTS = {
  slot01: '/src/assets/images/design_flyer_tech_summit_1797011468789.jpg',
  slot02: '/src/assets/images/design_flyer_hackathon_01_1797012185063.jpg',
  slot03: '/src/assets/images/design_flyer_robotics_stem_1797011469042.jpg',
  slot04: '/src/assets/images/design_poster_dev_conference_02_1797012185631.jpg',
  slot05: '/src/assets/images/design_promo_launch_card_03_1797012185945.jpg',
  slot06: '/src/assets/images/design_edu_infographic_04_1797012186729.jpg',
  slot07: '/src/assets/images/work_graphic_identity_1797010598691.jpg',
  slot08: '/src/assets/images/design_editorial_cover_05_1797012186638.jpg',
  slot09: '/src/assets/images/design_social_suite_06_1797012186735.jpg',
  slot10: '/src/assets/images/work_tech_education_1797010599413.jpg',
} as const;

export type GraphicDesignAssetSlotKey = keyof typeof GRAPHIC_DESIGN_ASSET_SLOTS;
