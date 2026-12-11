/** Sfeerbeelden per activiteit; dit zijn geen foto's van echte deelnemers of locaties. */
export const ACTIVITY_IMAGES: Record<string, string> = {
 coffee: "/images/coffee.webp", walk: "/images/walk.webp", concert: "/images/concert.webp", boardgames: "/images/boardgames.webp", cycling: "/images/cycling.webp", food: "/images/food.webp", museum: "/images/creative.webp", creative: "/images/creative.webp", sport: "/images/sport.webp", film: "/images/film.webp", other: "/images/walk.webp",
};
export function activityImage(category:string){return ACTIVITY_IMAGES[category]??"/images/friends.webp";}
