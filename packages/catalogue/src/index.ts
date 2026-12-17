import type { Dish, Fruit, Drink, Library } from '@family-menu/planner';
import starter from './starter.json';
/** Versioned starter cuisine pack. The database holds the same rows (scope = 'global'). */
export const STARTER = starter as unknown as { version: string; dishes: Dish[]; fruits: Fruit[]; drinks: Drink[] };
export function starterLibrary(): Library {
  return { dishes: Object.fromEntries(STARTER.dishes.map(d => [d.id, d])), fruits: STARTER.fruits, drinks: STARTER.drinks, enabled: () => true };
}
