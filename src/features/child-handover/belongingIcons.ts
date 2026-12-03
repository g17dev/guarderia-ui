import { Backpack, ShoppingBag, Briefcase, Box, Package, GlassWater, BottleWine, Milk, Baby, CookingPot, Utensils, Shirt, HatGlasses, Footprints, Hand, Ribbon, Droplets, Bath, Brush, Sun, Waves, Bed, ToyBrick, Gamepad2, Circle, Puzzle, Music, Shapes, BookOpen, NotebookPen, Pencil, Eraser, PenTool, Folder, Umbrella, Glasses, KeyRound, Cookie } from "lucide-react";
import { getPersonalCategory, type PersonalIconName } from "./personalBelongingCatalog.ts";
import type { BelongingKind, PersonalCategory } from "./belongings.ts";

export const personalBelongingIcons = { Backpack, ShoppingBag, Briefcase, Box, Package, GlassWater, BottleWine, Milk, Baby, CookingPot, Utensils, Shirt, HatGlasses, Footprints, Hand, Ribbon, Droplets, Bath, Brush, Sun, Waves, Bed, ToyBrick, Gamepad2, Circle, Puzzle, Music, Shapes, BookOpen, NotebookPen, Pencil, Eraser, PenTool, Folder, Umbrella, Glasses, KeyRound, Cookie } satisfies Record<PersonalIconName, typeof Package>;
// Preserve the existing shortcut icons; custom categories use the catalog.
export const shortcutBelongingIcons = { backpack: Backpack, water: BottleWine, container: CookingPot, toy: Gamepad2, lunchbox: Utensils, bottle: Milk, clothes: Shirt, blanket: Waves, diapers: Package };
export function getBelongingIcon(kind: BelongingKind, category?: PersonalCategory) {
  return kind === "custom" ? personalBelongingIcons[getPersonalCategory(category ?? "generic").icon] : shortcutBelongingIcons[kind];
}
