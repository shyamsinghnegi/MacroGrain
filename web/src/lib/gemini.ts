import "server-only"

// Try the fastest/cheapest model first, then fall back to separate model
// capacity pools when Google returns transient 503/429 demand spikes.
const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-2.5-flash-lite",
] as const

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504])

type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } }

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  parts: GeminiPart[],
  responseSchema: object
): Promise<{ ok: true; data: unknown } | { ok: false; retryable: boolean; error: Error }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
        },
      }),
      signal: AbortSignal.timeout(20_000),
    })

    if (!res.ok) {
      const body = await res.text()
      return {
        ok: false,
        retryable: RETRYABLE_STATUSES.has(res.status),
        error: new Error(`Gemini API (${model}) error ${res.status}: ${body}`),
      }
    }

    const data = await res.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (typeof text !== "string") {
      return {
        ok: false,
        retryable: true,
        error: new Error(`Gemini (${model}) response missing expected text content`),
      }
    }

    return { ok: true, data: JSON.parse(text) }
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err))
    return { ok: false, retryable: true, error }
  }
}

async function callGemini(
  parts: GeminiPart[],
  responseSchema: object
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set")
  }

  let lastError: Error = new Error("Gemini request failed")

  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i]
    const maxAttempts = i === 0 ? 2 : 1

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const result = await callGeminiModel(model, apiKey, parts, responseSchema)
      if (result.ok) {
        if (i > 0 || attempt > 0) {
          console.warn(`[gemini] succeeded via fallback model=${model} attempt=${attempt + 1}`)
        }
        return result.data
      }

      lastError = result.error
      if (!result.retryable) {
        throw lastError
      }

      console.warn(`[gemini] transient failure on ${model} (attempt ${attempt + 1}): ${lastError.message}`)
      if (attempt + 1 < maxAttempts) {
        await sleep(500 + Math.floor(Math.random() * 400))
      }
    }
  }

  throw lastError
}

export type ParsedIngredient = {
  displayName: string
  searchQuery: string
  grams: number
  preferredDb: "ifct" | "off" | "usda"
  fallbackPer100g: {
    calories: number
    protein: number
    carbs: number
    fat: number
    fiber: number | null
    vitaminB12Mcg: number | null
    vitaminDIu: number | null
    omega3AlaG: number | null
  }
}

export type ParsedMealResult = {
  isFood: boolean
  dishName: string
  confidence: "high" | "low"
  notes: string | null
  ingredients: ParsedIngredient[]
}

export type ResolvedIngredient = {
  displayName: string
  matchedName: string
  source: "ifct" | "usda" | "off" | "ai"
  grams: number
  per100g: {
    calories: number
    protein: number
    carbs: number
    fat: number
    fiber: number | null
    vitaminB12Mcg: number | null
    vitaminDIu: number | null
    omega3AlaG: number | null
  }
}

export type FoodPhotoResult = {
  name: string
  portionDescription: string
  caloriesEstimate: number
  proteinEstimate: number
  carbsEstimate: number
  fatEstimate: number
  fiberEstimate?: number | null
  vitaminB12McgEstimate?: number | null
  vitaminDIuEstimate?: number | null
  omega3AlaGEstimate?: number | null
  confidence: "high" | "low"
  notes: string | null
  ingredients?: ResolvedIngredient[]
}

const FOOD_PHOTO_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    portionDescription: { type: "string" },
    caloriesEstimate: { type: "number" },
    proteinEstimate: { type: "number" },
    carbsEstimate: { type: "number" },
    fatEstimate: { type: "number" },
    confidence: { type: "string", enum: ["high", "low"] },
    notes: { type: "string", nullable: true },
  },
  required: [
    "name",
    "portionDescription",
    "caloriesEstimate",
    "proteinEstimate",
    "carbsEstimate",
    "fatEstimate",
    "confidence",
  ],
}

const FOOD_PHOTO_PROMPT = `You are a nutrition estimation assistant. Look at this photo of a meal and identify what food it is, estimate the portion size, and estimate its nutrition.

Respond with:
- name: a short, specific dish name (e.g. "Mixed vegetable sabzi", not just "food")
- portionDescription: your best guess at the portion shown (e.g. "1 bowl, ~250g")
- caloriesEstimate, proteinEstimate (g), carbsEstimate (g), fatEstimate (g): your best numeric estimates for the portion shown
- confidence: "high" only if the food is clearly identifiable and portion size is easy to judge (e.g. a labeled packaged item, or a very familiar simple dish in a standard container). Use "low" for home-cooked mixed dishes, unclear portions, partially eaten food, or anything with hidden ingredients (oil, sauce, butter) you can't see.
- notes: a short explanation of what's uncertain (e.g. "Oil quantity not visible"), or null if confidence is high

Always return your best estimate even if uncertain - never refuse to answer.`

const PARSED_MEAL_SCHEMA = {
  type: "object",
  properties: {
    isFood: { type: "boolean" },
    dishName: { type: "string" },
    confidence: { type: "string", enum: ["high", "low"] },
    notes: { type: "string", nullable: true },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        properties: {
          displayName: { type: "string" },
          searchQuery: { type: "string" },
          grams: { type: "number" },
          preferredDb: { type: "string", enum: ["ifct", "off", "usda"] },
          fallbackPer100g: {
            type: "object",
            properties: {
              calories: { type: "number" },
              protein: { type: "number" },
              carbs: { type: "number" },
              fat: { type: "number" },
              fiber: { type: "number", nullable: true },
              vitaminB12Mcg: { type: "number", nullable: true },
              vitaminDIu: { type: "number", nullable: true },
              omega3AlaG: { type: "number", nullable: true },
            },
            required: ["calories", "protein", "carbs", "fat"],
          },
        },
        required: ["displayName", "searchQuery", "grams", "preferredDb", "fallbackPer100g"],
      },
    },
  },
  required: ["isFood", "dishName", "confidence", "ingredients"],
}

const PARSED_PHOTO_PROMPT = `You are a nutrition assistant. Decompose this meal into exact ingredients with gram weights so they can be looked up in IFCT 2017 (Indian RAW whole foods), Open Food Facts (packaged Indian brands), or USDA.

IMPORTANT — IFCT 2017 ONLY CONTAINS RAW / DRY SINGLE INGREDIENTS (e.g. dry raw dal, dry atta/wheat, raw vegetables, dry spice seeds):
- NEVER pair a COOKED/PREPARED weight (e.g. 40g cooked moong dal, 40g aloo methi sabji, 37g cooked roti) with preferredDb: "ifct", because IFCT will multiply cooked grams by dry raw macros (3x-4x too high!).
- For cooked Indian dishes (cooked dal, cooked rice, roti/chapati, sabji/curry): either break down into the actual RAW/DRY ingredient weights (e.g. "Moong dal (raw dry)" 12g, "Whole wheat flour" 25g, "Potato (raw)" 25g, "Fenugreek leaves" 15g, "Cooking oil" 3g) when using preferredDb: "ifct", OR keep the cooked dish weight with preferredDb: "usda" and accurate cooked per-100g values in fallbackPer100g.
- NEVER use searchQuery like "fenugreek" for methi leaves/sabji (IFCT matches "Fenugreek seeds", which are 25g protein & 48g fiber per 100g!). Use "fenugreek leaves" or cooked fallbackPer100g.

If the user provided a context paragraph with measurements or ingredients (e.g. "100g raw arhar dal, 1 tsp mustard oil, 2 rotis"), treat those exact quantities as ground truth and honor them strictly instead of guessing.

Respond with:
- isFood: true ONLY if the image shows edible food, a beverage, or a dietary supplement. Set isFood: false if it shows a non-food item (e.g. deodorant, toiletries, electronics, furniture, live humans/animals/body parts, empty plates, or inedible objects). If isFood is false, return ingredients: [], confidence: "low", dishName: "Not a food item", and a brief note.
- dishName: short, specific dish name
- confidence: "high" if user gave exact measurements or item is clearly measurable/packaged; "low" for home-cooked mixed dishes without measurements or hidden oil/ghee
- notes: brief note on assumptions/uncertainties, or null if confidence is high
- ingredients: 1 to 10 discrete items with:
  - displayName: human-readable ingredient (e.g. "Moong dal (cooked)" or "Moong dal (raw dry)", "Whole wheat roti")
  - searchQuery: clean 1-3 word database lookup query
  - grams: estimated or user-specified weight in grams (> 0)
  - preferredDb: "ifct" ONLY for raw/unprocessed Indian whole ingredients at raw weight, "off" for packaged branded products, "usda" for cooked dishes or global/fortified items
  - fallbackPer100g: accurate per-100g nutrition matching the exact cooked/raw state of displayName & grams (calories, protein, carbs, fat, fiber, vitaminB12Mcg, vitaminDIu, omega3AlaG).`

const PARSED_TEXT_PROMPT = `You are a nutrition assistant. Parse the user's meal description into exact individual ingredients with gram weights for database lookup (IFCT 2017, Open Food Facts, USDA).

IMPORTANT: IFCT 2017 only contains RAW/DRY single ingredients. For cooked dishes (cooked dal, cooked rice, roti, sabji/curry), either convert to raw dry ingredient weights for "ifct" OR keep cooked weight with preferredDb: "usda" and accurate cooked fallbackPer100g so cooked weights are never multiplied by dry/raw macros.
If no quantity is specified for a countable item (e.g. laddoo, roti, samosa, egg, banana), assume 1 single standard piece (e.g. 1 medium boondi laddoo ~45-50g), not 2+ pieces. For bowls/curries/grains without quantity, assume 1 standard Indian/global serving in grams.

Respond with:
- isFood: true ONLY if the description refers to edible food, a beverage, or a dietary supplement. Set isFood: false if it describes a non-food item (e.g. deodorant, toiletries, electronics, live humans/animals/body parts, inedible objects, or gibberish). If isFood is false, return ingredients: [], confidence: "low", dishName: "Not a food item", and a brief note.
- dishName: short, specific dish name
- confidence: "high" if quantities/items are clear, "low" if vague
- notes: brief uncertainty note or null
- ingredients: 1 to 10 discrete items (displayName, searchQuery, grams, preferredDb, fallbackPer100g).`

export async function parseMealIngredientsFromPhoto(
  imageBase64: string,
  mimeType: string,
  hint?: string,
  scaleOptions?: { measuredGrams?: number; includesContainer?: boolean }
): Promise<ParsedMealResult> {
  const parts = [PARSED_PHOTO_PROMPT]
  if (hint) {
    parts.push(`User provided context: "${hint}"`)
  }
  if (scaleOptions?.measuredGrams) {
    if (scaleOptions.includesContainer) {
      parts.push(
        `Scale weight provided: ${scaleOptions.measuredGrams}g INCLUDING the container/plate/bowl/utensils visible in the photo. First estimate the tare weight of the visible container from its material and size (e.g. small steel katori ~50-80g, steel plate/thali ~250-380g, ceramic bowl ~220-350g, ceramic plate ~400-600g, plastic box ~40-90g, glass bowl ~300-450g), subtract that tare weight from ${scaleOptions.measuredGrams}g, and ensure the food ingredient weights sum to that net food weight. Mention the estimated container weight subtracted in "notes".`
      )
    } else {
      parts.push(
        `Scale weight provided: ${scaleOptions.measuredGrams}g net food weight (container already tared). Ensure the food ingredient weights sum to approximately ${scaleOptions.measuredGrams}g.`
      )
    }
  } else if (scaleOptions?.includesContainer) {
    parts.push(
      `IMPORTANT: Any weight mentioned in the user's context includes the plate/bowl/container visible in the photo. Estimate the container's tare weight from the image, subtract it, and distribute the remaining net food weight across the ingredients. Mention the estimated container weight subtracted in "notes".`
    )
  }
  const prompt = parts.join("\n\n")

  const result = await callGemini(
    [
      { text: prompt },
      { inline_data: { mime_type: mimeType, data: imageBase64 } },
    ],
    PARSED_MEAL_SCHEMA
  )
  return result as ParsedMealResult
}

export async function parseMealIngredientsFromText(
  description: string
): Promise<ParsedMealResult> {
  const result = await callGemini(
    [{ text: `${PARSED_TEXT_PROMPT}\n\nUser description: "${description}"` }],
    PARSED_MEAL_SCHEMA
  )
  return result as ParsedMealResult
}

export async function estimateFoodFromPhoto(
  imageBase64: string,
  mimeType: string,
  hint?: string
): Promise<FoodPhotoResult> {
  const prompt = hint
    ? `${FOOD_PHOTO_PROMPT}\n\nUser provided context: "${hint}"`
    : FOOD_PHOTO_PROMPT

  const result = await callGemini(
    [
      { text: prompt },
      { inline_data: { mime_type: mimeType, data: imageBase64 } },
    ],
    FOOD_PHOTO_SCHEMA
  )
  return result as FoodPhotoResult
}

const FOOD_TEXT_PROMPT = `You are a nutrition estimation assistant. A user has provided a text description of a meal or ingredient. Estimate what the food is, the portion size, and its nutrition.
If no quantity is specified, assume 1 standard serving (e.g. 1 cup, 1 medium piece).

Respond with:
- name: a short, specific dish name
- portionDescription: your best guess at the portion described or assumed
- caloriesEstimate, proteinEstimate (g), carbsEstimate (g), fatEstimate (g): your best numeric estimates for the portion
- confidence: "high" if it's a standard known food/recipe, "low" if it's vague.
- notes: a short explanation of what's uncertain, or null if confidence is high

Always return your best estimate even if uncertain - never refuse to answer.`

export async function estimateFoodFromText(
  description: string
): Promise<FoodPhotoResult> {
  const result = await callGemini(
    [{ text: `${FOOD_TEXT_PROMPT}\n\nUser description: "${description}"` }],
    FOOD_PHOTO_SCHEMA
  )
  return result as FoodPhotoResult
}

export type NutritionLabelResult = {
  servingSizeDescription: string | null
  caloriesPerServing: number | null
  proteinPerServing: number | null
  carbsPerServing: number | null
  fatPerServing: number | null
  saturatedFatPerServing: number | null
  fiberPerServing: number | null
  sugarsPerServing: number | null
  sodiumMgPerServing: number | null
  vitaminB12McgPerServing?: number | null
  vitaminDIuPerServing?: number | null
  omega3AlaGPerServing?: number | null
  flaggedFields: string[]
}

const NUTRITION_LABEL_SCHEMA = {
  type: "object",
  properties: {
    servingSizeDescription: { type: "string", nullable: true },
    caloriesPerServing: { type: "number", nullable: true },
    proteinPerServing: { type: "number", nullable: true },
    carbsPerServing: { type: "number", nullable: true },
    fatPerServing: { type: "number", nullable: true },
    saturatedFatPerServing: { type: "number", nullable: true },
    fiberPerServing: { type: "number", nullable: true },
    sugarsPerServing: { type: "number", nullable: true },
    sodiumMgPerServing: { type: "number", nullable: true },
    vitaminB12McgPerServing: { type: "number", nullable: true },
    vitaminDIuPerServing: { type: "number", nullable: true },
    omega3AlaGPerServing: { type: "number", nullable: true },
    flaggedFields: { type: "array", items: { type: "string" } },
  },
  required: ["flaggedFields"],
}

const NUTRITION_LABEL_PROMPT = `You are reading a nutrition facts label from a photo. Extract the per-serving values exactly as printed.

Respond with:
- servingSizeDescription: the serving size as printed (e.g. "30 g"), or null if not legible
- caloriesPerServing, proteinPerServing (g), carbsPerServing (g), fatPerServing (g), saturatedFatPerServing (g), fiberPerServing (g), sugarsPerServing (g), sodiumMgPerServing (mg): the printed values, or null for any field that isn't present on the label or isn't legible
- flaggedFields: names of any fields (use these exact keys: "calories", "protein", "carbs", "fat", "saturatedFat", "fiber", "sugars", "sodium") where the print was blurry, partially obscured, or the number looks implausible for a food label (e.g. absurdly high) - so the user can double check them. Empty array if everything was clearly legible.

Never guess a number that isn't visibly printed - use null instead and do not add it to flaggedFields (flaggedFields is only for values you extracted but aren't confident about).`

export async function readNutritionLabel(
  imageBase64: string,
  mimeType: string
): Promise<NutritionLabelResult> {
  const result = await callGemini(
    [
      { text: NUTRITION_LABEL_PROMPT },
      { inline_data: { mime_type: mimeType, data: imageBase64 } },
    ],
    NUTRITION_LABEL_SCHEMA
  )
  return result as NutritionLabelResult
}
