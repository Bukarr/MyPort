/**
 * Centralized media asset paths for profile imagery and project cover images.
 *
 * Swap any image path here (or replace the file at that path) to update
 * visuals across the portfolio without editing component code.
 * Graphic design carousel assets are managed in ./graphicDesignAssets.ts.
 */
export const PROFILE_MEDIA = {
  heroStudio: '/src/assets/images/work_fullstack_system_1797010597706.jpg',
} as const;

export const PROJECT_COVER_ASSETS = {
  syllabix: '/src/assets/images/project_syllabix_cover_1797011468368.jpg',
  campulse: '/src/assets/images/project_campulse_cover_1797011468241.jpg',
  airis: '/src/assets/images/project_airis_cover_1797011468045.jpg',
} as const;

export { GRAPHIC_DESIGN_ASSET_SLOTS } from './graphicDesignAssets';
