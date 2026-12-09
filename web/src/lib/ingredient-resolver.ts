import "server-only"

import { db } from "@/db"
import { foods } from "@/db/schema"
import { and, eq, like } from "drizzle-orm"
import { searchIfct } from "./ifct"
import { searchFoodsByName } from "./open-food-facts"
import { searchUsdaFoods } from "./usda"
import type { FoodPhotoResult, ParsedMealResult, ResolvedIngredient } from "./gemini"

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ])
}

function isPlausibleDbMatch(
  item: ParsedMealResult["ingredients"][number],
  matchedName: string,
  caloriesPer100g: number,
  proteinPer100g: number
): boolean {
  const displayLower = item.displayName.toLowerCase()
  const matchedLower = matchedName.toLowerCase()

  // Reject dry spice seeds / pasta / flour / uncooked matches when the dish isn't those
  const mismatchedTokens = ["seeds", "spaghetti", "pasta", "noodles", "flour", "powder", "uncooked"]
  for (const token of mismatchedTokens) {
    const singular = token.endsWith("s") ? token.slice(0, -1) : token
    if (matchedLower.includes(token) && !displayLower.includes(singular)) {
      return false
    }
  }

  // Reject cross-grain / cross-ingredient DB mismatches (e.g. "Gram flour (Besan)" -> "Wheat flour, refined")
  const queryLower = item.searchQuery.toLowerCase()
  const distinctBases = [
    "wheat", "rice", "maize", "corn", "oats", "barley", "millet", "ragi",
    "jowar", "bajra", "soy", "potato", "chicken", "mutton", "fish", "egg", "paneer",
  ]
  for (const base of distinctBases) {
    const re = new RegExp(`\\b${base}\\b`)
    if (re.test(matchedLower) && !re.test(displayLower) && !re.test(queryLower)) {
      return false
    }
  }

  // Reject raw/dry DB matches when the item is a cooked/prepared dish and the
  // DB entry has >1.6x the calories or protein of Gemini's cooked fallback.
  const looksCookedOrMixed =
    /\b(cooked|prepared|boiled|steamed|fried|sabji|sabzi|subzi|dal|daal|curry|gravy|masala|bhaji|roti|chapati|paratha|naan|khichdi|pulao|biryani|soup)\b/.test(
      displayLower
    )
  if (looksCookedOrMixed) {
    const fbCal = Math.max(20, item.fallbackPer100g.calories)
    const fbPro = Math.max(1, item.fallbackPer100g.protein)
    if (caloriesPer100g > fbCal * 1.6 || proteinPer100g > fbPro * 1.6) {
      return false
    }
  }

  return true
}

async function resolveSingleIngredient(
  item: ParsedMealResult["ingredients"][number]
): Promise<ResolvedIngredient> {
  const grams = Math.max(1, Number(item.grams) || 100)
  const query = item.searchQuery.trim() || item.displayName.trim()
  const displayLower = item.displayName.toLowerCase()

  // Cooked/mixed Indian dishes frequently fuzzy-match dry seeds, uncooked flour,
  // or pasta in IFCT/USDA (e.g. "Methi aloo sabji" -> "Fenugreek seeds", "Lal masoor
  // daal" -> "Red lentil spaghetti"). Use Gemini's cooked estimate directly for them.
  const isCookedDish =
    /\b(cooked|prepared|boiled|steamed|fried|sabji|sabzi|subzi|dal|daal|curry|gravy|masala|bhaji|roti|chapati|paratha|naan|khichdi|pulao|biryani|soup|raita|chutney|halwa|kheer|dosa|idli|upma|poha)\b/.test(
      displayLower
    )

  if (!isCookedDish) {
    try {
    // 1. Indian staples: check local D1 IFCT cache first, then @ifct2017/compositions
    if (item.preferredDb === "ifct") {
      const localIfct = await db
        .select()
        .from(foods)
        .where(and(eq(foods.source, "ifct"), like(foods.name, `%${query}%`)))
        .limit(1)

      if (
        localIfct[0] &&
        isPlausibleDbMatch(
          item,
          localIfct[0].name,
          localIfct[0].caloriesPer100g,
          localIfct[0].proteinPer100g
        )
      ) {
        const f = localIfct[0]
        return {
          displayName: item.displayName,
          matchedName: f.name,
          source: "ifct",
          grams,
          per100g: {
            calories: f.caloriesPer100g,
            protein: f.proteinPer100g,
            carbs: f.carbsPer100g,
            fat: f.fatPer100g,
            fiber: f.fiberPer100g ?? item.fallbackPer100g.fiber ?? null,
            vitaminB12Mcg: f.vitaminB12Per100g ?? item.fallbackPer100g.vitaminB12Mcg ?? null,
            vitaminDIu: f.vitaminDPer100g ?? item.fallbackPer100g.vitaminDIu ?? null,
            omega3AlaG: f.omega3AlaPer100g ?? item.fallbackPer100g.omega3AlaG ?? null,
          },
        }
      }

      const ifctHit = await searchIfct(query)
      if (
        ifctHit &&
        isPlausibleDbMatch(
          item,
          ifctHit.name,
          ifctHit.caloriesPer100g,
          ifctHit.proteinPer100g
        )
      ) {
        return {
          displayName: item.displayName,
          matchedName: ifctHit.name,
          source: "ifct",
          grams,
          per100g: {
            calories: ifctHit.caloriesPer100g,
            protein: ifctHit.proteinPer100g,
            carbs: ifctHit.carbsPer100g,
            fat: ifctHit.fatPer100g,
            fiber: ifctHit.fiberPer100g ?? item.fallbackPer100g.fiber ?? null,
            vitaminB12Mcg: item.fallbackPer100g.vitaminB12Mcg ?? null,
            vitaminDIu: ifctHit.vitaminDPer100g ?? item.fallbackPer100g.vitaminDIu ?? null,
            omega3AlaG: ifctHit.omega3AlaPer100g ?? item.fallbackPer100g.omega3AlaG ?? null,
          },
        }
      }
    }

    // 2. Packaged / branded Indian items: Open Food Facts
    if (item.preferredDb === "off") {
      const offOutcome = await withTimeout(searchFoodsByName(query, 1, 3), 3500)
      const hit = offOutcome?.results?.find((r) =>
        isPlausibleDbMatch(item, r.name, r.caloriesPer100g, r.proteinPer100g)
      )
      if (hit) {
        return {
          displayName: item.displayName,
          matchedName: hit.brand ? `${hit.name} (${hit.brand})` : hit.name,
          source: "off",
          grams,
          per100g: {
            calories: hit.caloriesPer100g,
            protein: hit.proteinPer100g,
            carbs: hit.carbsPer100g,
            fat: hit.fatPer100g,
            fiber: hit.fiberPer100g ?? item.fallbackPer100g.fiber ?? null,
            vitaminB12Mcg: hit.vitaminB12Per100g ?? item.fallbackPer100g.vitaminB12Mcg ?? null,
            vitaminDIu: hit.vitaminDPer100g ?? item.fallbackPer100g.vitaminDIu ?? null,
            omega3AlaG: hit.omega3AlaPer100g ?? item.fallbackPer100g.omega3AlaG ?? null,
          },
        }
      }
    }

    // 3. Global / fortified items (or IFCT miss): USDA FoodData Central
    if (process.env.USDA_API_KEY) {
      const usdaOutcome = await withTimeout(searchUsdaFoods(query, 5), 3500)
      const hit = usdaOutcome?.results?.find((r) =>
        isPlausibleDbMatch(item, r.name, r.caloriesPer100g, r.proteinPer100g)
      )
      if (hit) {
        return {
          displayName: item.displayName,
          matchedName: hit.name,
          source: "usda",
          grams,
          per100g: {
            calories: hit.caloriesPer100g,
            protein: hit.proteinPer100g,
            carbs: hit.carbsPer100g,
            fat: hit.fatPer100g,
            fiber: hit.fiberPer100g ?? item.fallbackPer100g.fiber ?? null,
            vitaminB12Mcg: hit.vitaminB12Per100g ?? item.fallbackPer100g.vitaminB12Mcg ?? null,
            vitaminDIu: hit.vitaminDPer100g ?? item.fallbackPer100g.vitaminDIu ?? null,
            omega3AlaG: hit.omega3AlaPer100g ?? item.fallbackPer100g.omega3AlaG ?? null,
          },
        }
      }
    }
  } catch (e) {
    console.warn(`[ingredient-resolver] Lookup failed for "${query}":`, e)
  }
  }

  // 4. Deterministic fallback to Gemini's per-100g estimate
  return {
    displayName: item.displayName,
    matchedName: item.displayName,
    source: "ai",
    grams,
    per100g: {
      calories: item.fallbackPer100g.calories,
      protein: item.fallbackPer100g.protein,
      carbs: item.fallbackPer100g.carbs,
      fat: item.fallbackPer100g.fat,
      fiber: item.fallbackPer100g.fiber ?? null,
      vitaminB12Mcg: item.fallbackPer100g.vitaminB12Mcg ?? null,
      vitaminDIu: item.fallbackPer100g.vitaminDIu ?? null,
      omega3AlaG: item.fallbackPer100g.omega3AlaG ?? null,
    },
  }
}

export async function resolveMealIngredients(parsed: ParsedMealResult): Promise<FoodPhotoResult> {
  const ingredients = await Promise.all(parsed.ingredients.map(resolveSingleIngredient))

  let totalGrams = 0
  let calories = 0
  let protein = 0
  let carbs = 0
  let fat = 0
  let fiber = 0
  let hasFiber = false
  let b12 = 0
  let hasB12 = false
  let vitD = 0
  let hasVitD = false
  let ala = 0
  let hasAla = false

  for (const ing of ingredients) {
    const ratio = ing.grams / 100
    totalGrams += ing.grams
    calories += ing.per100g.calories * ratio
    protein += ing.per100g.protein * ratio
    carbs += ing.per100g.carbs * ratio
    fat += ing.per100g.fat * ratio
    if (ing.per100g.fiber != null) {
      fiber += ing.per100g.fiber * ratio
      hasFiber = true
    }
    if (ing.per100g.vitaminB12Mcg != null) {
      b12 += ing.per100g.vitaminB12Mcg * ratio
      hasB12 = true
    }
    if (ing.per100g.vitaminDIu != null) {
      vitD += ing.per100g.vitaminDIu * ratio
      hasVitD = true
    }
    if (ing.per100g.omega3AlaG != null) {
      ala += ing.per100g.omega3AlaG * ratio
      hasAla = true
    }
  }

  return {
    name: parsed.dishName,
    portionDescription: `${ingredients.length} ingredient${ingredients.length === 1 ? "" : "s"}, ~${Math.round(totalGrams)}g`,
    caloriesEstimate: Math.round(calories * 10) / 10,
    proteinEstimate: Math.round(protein * 10) / 10,
    carbsEstimate: Math.round(carbs * 10) / 10,
    fatEstimate: Math.round(fat * 10) / 10,
    fiberEstimate: hasFiber ? Math.round(fiber * 10) / 10 : null,
    vitaminB12McgEstimate: hasB12 ? Math.round(b12 * 100) / 100 : null,
    vitaminDIuEstimate: hasVitD ? Math.round(vitD * 10) / 10 : null,
    omega3AlaGEstimate: hasAla ? Math.round(ala * 100) / 100 : null,
    confidence: parsed.confidence,
    notes: parsed.notes,
    ingredients,
  }
}
