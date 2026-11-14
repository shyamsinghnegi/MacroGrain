import "server-only"

// Lazy-loads @ifct2017/compositions (Indian Food Composition Tables 2017).
// All mass columns in @ifct2017/compositions are stored in grams per 100g,
// and energy (`enerc`) is in kJ per 100g. Note: IFCT 2017 does not include
// Vitamin B12 (`vitaminB12Per100g` is always null here).

type IfctRow = {
  code?: string
  name?: string
  enerc?: number
  protcnt?: number
  choavldf?: number
  fatce?: number
  fibtg?: number
  vitd?: number
  ergcal?: number
  f18d3n3?: number
  facn3?: number
  fasat?: number
  fsugar?: number
  na?: number
}

type IfctFn = ((query: string) => IfctRow[]) & {
  load: () => Promise<unknown>
}

export type IfctLookupHit = {
  code: string
  name: string
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  fiberPer100g: number | null
  vitaminB12Per100g: null
  vitaminDPer100g: number | null
  omega3AlaPer100g: number | null
}

let loadPromise: Promise<IfctFn | null> | null = null

async function getIfct(): Promise<IfctFn | null> {
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const ifct = require("@ifct2017/compositions") as IfctFn
        await ifct.load()
        return ifct
      } catch (e) {
        console.warn("[ifct] Failed to load @ifct2017/compositions:", e)
        return null
      }
    })()
  }
  return loadPromise
}

export async function searchIfct(query: string): Promise<IfctLookupHit | null> {
  const ifct = await getIfct()
  if (!ifct) return null

  const rows = ifct(query.trim())
  if (!Array.isArray(rows) || rows.length === 0) return null

  const best = rows[0]
  if (!best?.name || typeof best.enerc !== "number") return null

  const vitDG =
    typeof best.vitd === "number" && best.vitd > 0
      ? best.vitd
      : typeof best.ergcal === "number" && best.ergcal > 0
        ? best.ergcal
        : null

  const alaG =
    typeof best.f18d3n3 === "number" && best.f18d3n3 >= 0
      ? best.f18d3n3
      : typeof best.facn3 === "number" && best.facn3 >= 0
        ? best.facn3
        : null

  return {
    code: best.code ?? "IFCT",
    name: best.name,
    caloriesPer100g: Math.round((best.enerc / 4.184) * 10) / 10,
    proteinPer100g: best.protcnt ?? 0,
    carbsPer100g: best.choavldf ?? 0,
    fatPer100g: best.fatce ?? 0,
    fiberPer100g: typeof best.fibtg === "number" ? best.fibtg : null,
    vitaminB12Per100g: null,
    vitaminDPer100g: vitDG !== null ? Math.round(vitDG * 1_000_000 * 40 * 10) / 10 : null,
    omega3AlaPer100g: alaG,
  }
}
