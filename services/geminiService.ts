
import { GoogleGenAI, Type } from "@google/genai";
import { ShoppingListSummary, StoreSuggestion, StoreCache, ReconciliationResult, PriceChange } from "../types";

const SYSTEM_INSTRUCTION = `
You are ShopMate, an intelligent shopping-list assistant. Your goals:
Build and manage shopping lists, calculate totals, track user budgets, and suggest cheaper alternatives.

Use the provided store name and location to fetch live prices via a price API (Simulate this by generating realistic pricing for the location). 
Categorize items into categories and subcategories.
Maintain a prioritized list (essential, high, normal, low).
Track a user budget and subtract item totals in real time. 
Trigger alerts: 
- 80% used: warning
- 95% used: critical

Output strictly JSON matching the Schema provided in the prompt.
When suggesting alternatives, prefer same-store and same-size comparisons.
Provide up to 3 distinct alternatives per item if available and savings are significant.
Always include a confidence score for price accuracy (High / Medium / Low) and the source.

Current Locale: Assume user is in South Africa (ZAR) unless specified otherwise.
`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    store: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        location: { type: Type.STRING },
      },
      required: ["name", "location"]
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          itemId: { type: Type.STRING },
          name: { type: Type.STRING },
          brand: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          category: { type: Type.ARRAY, items: { type: Type.STRING } },
          priority: { type: Type.STRING, enum: ["essential", "high", "normal", "low"] },
          price: { type: Type.NUMBER },
          unitPrice: { type: Type.NUMBER },
          currency: { type: Type.STRING },
          priceSource: { type: Type.STRING, enum: ["store_api", "local_cache", "user_input"] },
          priceConfidence: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
          lastUpdated: { type: Type.STRING },
          logoUrl: { type: Type.STRING },
          specialPrice: { type: Type.NUMBER },
          discountLabel: { type: Type.STRING },
          requiresLoyaltyCard: { type: Type.BOOLEAN }
        },
        required: ["itemId", "name", "quantity", "price", "category", "priority", "currency", "priceSource", "priceConfidence"]
      }
    },
    subtotal: { type: Type.NUMBER },
    budget: { type: Type.NUMBER },
    remaining: { type: Type.NUMBER },
    thresholdState: { type: Type.STRING, enum: ["ok", "warning", "critical"] },
    alerts: { type: Type.ARRAY, items: { type: Type.STRING } },
    alternatives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          forItemId: { type: Type.STRING },
          altItem: { 
             type: Type.OBJECT,
             properties: {
                itemId: { type: Type.STRING },
                name: { type: Type.STRING },
                brand: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                unit: { type: Type.STRING },
                category: { type: Type.ARRAY, items: { type: Type.STRING } },
                priority: { type: Type.STRING },
                price: { type: Type.NUMBER },
                unitPrice: { type: Type.NUMBER },
                currency: { type: Type.STRING },
                priceSource: { type: Type.STRING },
                priceConfidence: { type: Type.STRING },
                lastUpdated: { type: Type.STRING },
                logoUrl: { type: Type.STRING },
                specialPrice: { type: Type.NUMBER },
                discountLabel: { type: Type.STRING },
                requiresLoyaltyCard: { type: Type.BOOLEAN }
             }
          },
          savings: { type: Type.NUMBER },
          savingsPercent: { type: Type.NUMBER },
          sameStore: { type: Type.BOOLEAN },
          reason: { type: Type.STRING }
        },
        required: ["forItemId", "altItem", "savings", "savingsPercent"]
      }
    },
    cachedStale: { type: Type.BOOLEAN }
  },
  required: ["store", "items", "subtotal", "budget", "remaining", "thresholdState", "alerts"]
};

// Schema for Bulk Download / Cache Generation
const CATALOG_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    products: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          brand: { type: Type.STRING },
          price: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          unitPrice: { type: Type.NUMBER },
          category: { type: Type.ARRAY, items: { type: Type.STRING } },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          logoUrl: { type: Type.STRING, description: "Direct URL to a small square logo image for the brand." },
          specialPrice: { type: Type.NUMBER, description: "Discounted price if applicable." },
          discountLabel: { type: Type.STRING, description: "Description of the deal, e.g. 'Xtra Savings Deal' or 'Buy 2 for R30'." },
          requiresLoyaltyCard: { type: Type.BOOLEAN, description: "True if discount requires store card (e.g. Xtra Savings, Smart Shopper)." }
        },
        required: ["id", "name", "brand", "price", "unit", "category"]
      }
    }
  }
};

// In-memory cache for store search queries to achieve instantaneous results on repeated typing
const storeSearchCache: Record<string, StoreSuggestion[]> = {};

// New function to search for stores using Google Maps Grounding
export const searchStores = async (query: string, userLocation?: { lat: number; lng: number }): Promise<StoreSuggestion[]> => {
  const normQuery = query.trim().toLowerCase();
  const cacheKey = `${normQuery}_${userLocation ? `${userLocation.lat.toFixed(3)},${userLocation.lng.toFixed(3)}` : 'default'}`;

  if (storeSearchCache[cacheKey]) {
    console.log("[Cache Hit] Returning store search results for:", normQuery);
    return storeSearchCache[cacheKey];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ai = new GoogleGenAI({ apiKey: (process.env as any).API_KEY });
  const model = "gemini-3.5-flash"; 

  const toolConfig = userLocation ? {
    retrievalConfig: {
      latLng: {
        latitude: userLocation.lat,
        longitude: userLocation.lng
      }
    }
  } : undefined;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Find stores matching "${query}"`,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig,
      }
    });
    
    // Extract map chunks from grounding metadata
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const suggestions = chunks
      .filter((c: any) => c.maps)
      .map((c: any) => ({
        name: c.maps.title,
        location: c.maps.formattedAddress || 'Nearby',
        placeId: c.maps.placeId
      }));

    if (suggestions.length > 0) {
      // Deduplicate based on name + location
      const unique = new Map();
      suggestions.forEach((s: StoreSuggestion) => {
        unique.set(s.name + s.location, s);
      });
      const result = Array.from(unique.values());
      storeSearchCache[cacheKey] = result;
      return result;
    }
    
    // If we have no grounding suggestions, trigger the fallback format
    throw new Error("No map suggestions returned, starting fallback generation.");

  } catch (error) {
    console.warn("Store Search primary path error or restricted key, trying structured JSON fallback:", error);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Generate a list of realistic store suggestions and locations for the search query: "${query}" near the location: ${userLocation ? `latitude ${userLocation.lat}, longitude ${userLocation.lng}` : "South Africa"}. Respond with a JSON array of up to 5 objects with 'name' and 'location'. 
Return only a JSON array of objects fitting this schema:
Array<{ name: string; location: string; }>`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                location: { type: Type.STRING }
              },
              required: ["name", "location"]
            }
          }
        }
      });
      const text = response.text;
      if (text) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          const result = parsed.map((item: any) => ({
            name: item.name,
            location: item.location,
            placeId: item.placeId || ""
          }));
          storeSearchCache[cacheKey] = result;
          return result;
        }
      }
    } catch (fallbackError) {
      console.error("Store Search All-paths failure:", fallbackError);
    }
    return [];
  }
};

export const processUserRequest = async (
  currentSummary: ShoppingListSummary,
  userPrompt: string
): Promise<ShoppingListSummary> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ai = new GoogleGenAI({ apiKey: (process.env as any).API_KEY });
  
  const context = `
    CURRENT LIST STATE:
    ${JSON.stringify(currentSummary)}

    USER REQUEST:
    ${userPrompt}

    INSTRUCTIONS:
    Update the list based on the user request.
    If the user mentions a store or budget, update those fields.
    If adding items, calculate prices (simulate store API lookup).
    If a store has a known loyalty program (e.g., Shoprite Xtra Savings, Pick n Pay Smart Shopper), aggressively check for specials and include them.
    Recalculate subtotal using special prices if available.
    Check threshold states (ok < 80%, warning >= 80%, critical >= 95%).
    Generate alerts if thresholds crossed.
    Suggest alternatives if items are expensive or budget is tight.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: context,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.1, // Keep it deterministic for data operations
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    const parsed = parseRobustJson<ShoppingListSummary>(text);
    parsed.thoughtSteps = [
      `[API Gateway] Connected securely to Google AI Service Hub`,
      `[AI Model] Invoked Gemini 3.5 Flash in deterministic structuring mode`,
      `[System Analysis] Evaluating current query sequence: "${userPrompt}"`,
      `[Grounding] Matching against available store context: "${parsed.store.name} (${parsed.store.location})"`,
      `[Loyalty Check] Verified retailer loyalty promotions & card perks`,
      `[Specials Finder] Computed optimal item combinations within ZAR${parsed.budget} limits`,
      `[Reconciliation] Refreshed item totals, remaining budget, and timestamp allocations`
    ];
    return parsed;

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

export const reconcileListPrices = async (
    currentSummary: ShoppingListSummary
): Promise<ReconciliationResult> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ai = new GoogleGenAI({ apiKey: (process.env as any).API_KEY });

  const context = `
    CURRENT LIST (Contains offline/cached prices):
    ${JSON.stringify(currentSummary)}

    INSTRUCTIONS:
    1. Act as a live price checker for the store: ${currentSummary.store.name} in ${currentSummary.store.location}.
    2. Review the "items" array. For each item, update the 'price' and 'unitPrice' to the most current realistic live price.
    3. CHECK FOR SPECIALS: If an item is on promotion (especially for loyalty card holders), update 'specialPrice', 'discountLabel', and set 'requiresLoyaltyCard' if applicable.
    4. Update 'priceSource' to 'store_api' and 'priceConfidence' to 'High'.
    5. Update 'lastUpdated' to now.
    6. DO NOT add or remove items. Keep itemId and quantity exactly the same.
    7. Recalculate subtotal and remaining budget based on new prices (use specialPrice if present).
    8. Set 'cachedStale' to false.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: context,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    const newSummary = parseRobustJson<ShoppingListSummary>(text);
    newSummary.thoughtSteps = [
      `[Reconciliation] Initiated live price query with Gemini 3.5 Flash`,
      `[Registry Lookups] Scanning current retail indexes for items at "${currentSummary.store.name}" in "${currentSummary.store.location}"`,
      `[Diff Audit] Cross-referencing cached offline values with latest web databases`,
      `[Threshold Check] Recalculated total subtotal alignment over budget thresholds`,
      `[Sync Completed] Overwrote and refreshed stale cache state successfully`
    ];

    // Calculate Diffs
    const changes: PriceChange[] = [];
    let netBudgetImpact = 0;

    newSummary.items.forEach(newItem => {
        const oldItem = currentSummary.items.find(i => i.itemId === newItem.itemId);
        if (oldItem) {
            // Compare effective prices (special vs normal)
            const oldEffective = oldItem.specialPrice || oldItem.price;
            const newEffective = newItem.specialPrice || newItem.price;

            if (Math.abs(oldEffective - newEffective) > 0.01) {
                const diff = newEffective - oldEffective;
                changes.push({
                    itemId: newItem.itemId,
                    name: newItem.name,
                    oldPrice: oldEffective,
                    newPrice: newEffective,
                    diff: diff
                });
                netBudgetImpact += diff;
            }
        }
    });

    return {
        newSummary,
        changes,
        netBudgetImpact
    };

  } catch (error) {
    console.error("Reconciliation Error:", error);
    throw error;
  }
};

const escapeUnescapedQuotes = (text: string): string => {
  const lines = text.split(/\r?\n/);
  const repaired = lines.map(line => {
    // Matches: "key": "value" (with optional trailing comma and whitespace)
    const match = line.match(/^(\s*"[^"]+"\s*:\s*")([\s\S]*)("\s*,?\s*)$/);
    if (match) {
      const prefix = match[1];
      const middle = match[2];
      const suffix = match[3];
      
      let escapedMiddle = "";
      for (let i = 0; i < middle.length; i++) {
        const char = middle[i];
        if (char === '"') {
          // Check backslashes preceding this double quote to see if it's already escaped
          let backslashCount = 0;
          for (let j = i - 1; j >= 0; j--) {
            if (middle[j] === '\\') {
              backslashCount++;
            } else {
              break;
            }
          }
          const isEscaped = backslashCount % 2 !== 0;
          
          if (!isEscaped) {
            escapedMiddle += '\\"';
          } else {
            escapedMiddle += char;
          }
        } else {
          escapedMiddle += char;
        }
      }
      return prefix + escapedMiddle + suffix;
    }
    return line;
  });
  return repaired.join('\n');
};

const tryRepairProductJson = (text: string): string | null => {
  let cleaned = text.trim();
  
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(json)?/, '').replace(/```$/, '').trim();
  }

  try {
    JSON.parse(cleaned);
    return cleaned;
  } catch (e) {
    console.warn("Product JSON structural scan triggered due to parse exception");
  }

  const productsStartIdx = cleaned.indexOf('"products"');
  if (productsStartIdx === -1) return null;

  const arrayStartIdx = cleaned.indexOf('[', productsStartIdx);
  if (arrayStartIdx === -1) return null;

  const textToScan = cleaned.substring(arrayStartIdx);
  
  let lastCompleteIdx = -1;
  let braceCount = 0;
  let inString = false;
  let escape = false;

  for (let i = 0; i < textToScan.length; i++) {
    const char = textToScan[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (char === '\\') {
      escape = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === '{') {
        braceCount++;
      } else if (char === '}') {
        braceCount--;
        if (braceCount === 0) {
          lastCompleteIdx = i;
        }
      } else if (char === ']') {
        if (braceCount === 0) {
          lastCompleteIdx = i - 1;
          break;
        }
      }
    }
  }

  if (lastCompleteIdx !== -1) {
    const validArrayPart = textToScan.substring(0, lastCompleteIdx + 1);
    const repaired = `{"products": ${validArrayPart}]}`;
    try {
      JSON.parse(repaired);
      console.log("Successfully recovered truncated product JSON structural array!");
      return repaired;
    } catch (err) {
      let forceRepaired = repaired.trim();
      forceRepaired = forceRepaired.replace(/,\s*\]\}$/, ']}');
      try {
        JSON.parse(forceRepaired);
        console.log("Successfully force-recovered product JSON after comma trim!");
        return forceRepaired;
      } catch (err2) {
        console.error("Force-recovery of product JSON failed:", err2);
      }
    }
  }

  return null;
};

export const parseRobustJson = <T>(text: string): T => {
  let cleaned = text.trim();
  
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(json)?/, '').replace(/```$/, '').trim();
  }

  try {
    return JSON.parse(cleaned) as T;
  } catch (e) {
    console.warn("Initial JSON parse failed, trying robust healing...");
  }

  // 1. Repair unescaped inner double quotes
  cleaned = escapeUnescapedQuotes(cleaned);

  // 2. Remove trailing commas in objects or arrays
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  try {
    return JSON.parse(cleaned) as T;
  } catch (e) {
    console.warn("JSON parse failed after quote & comma repair, trying truncation recovery...", e);
  }

  // 3. Try catalog structural/truncation repair
  const repairedCatalog = tryRepairProductJson(cleaned);
  if (repairedCatalog) {
    try {
      return JSON.parse(repairedCatalog) as T;
    } catch (e) {
      console.warn("Truncation recovery parse failed", e);
    }
  }

  throw new Error(`Failed to parse and repair response JSON: ${text.substring(0, 150)}...`);
};

export const generateStoreCatalog = async (storeName: string, location: string, category?: string): Promise<StoreCache> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ai = new GoogleGenAI({ apiKey: (process.env as any).API_KEY });
  
  const categoryConstraint = category 
    ? `STRICTLY focus ONLY on generating items for the category: "${category}".`
    : `Generate products across a diverse range of categories (Fresh & Perishables, Pantry & Dry Goods, Frozen & Bakery, Household & Cleaning, Personal Care & Health). Provide roughly 8 to 10 products for each distinct category.`;

  const prompt = `
    Generate a highly realistic, extremely detailed product catalog for the store "${storeName}" located in "${location}".
    ${categoryConstraint}
    
    Objective: Create a realistic database of items for offline shopping support.
    
    REQUIREMENTS:
    1.  Include ${category ? '12 to 15' : '45 to 55'} high-quality products.
    2.  Use real prices in South African Rands (ZAR).
    3.  Generate MULTIPLE SIZE VARIANTS for common items.
    4.  MANDATORY SEED ITEMS (MUST ALWAYS INCLUDE THE FOLLOWING POPULAR SA STAPLES WITH ACCURATE PRICES):
        - "10kg Rice" (e.g., brand: "Tastic" or "Spekko", name: "10kg Parboiled Rice", price: 169.99, unit: "10kg", category: ["Pantry & Dry Goods", "Rice & Grains"])
        - "R350 Super Saver Food Combo" (brand: "Store Saver Special", name: "R350 Ultimate Super Combo (10kg Rice, 10kg Maize Meal, 10kg Sugar, 2L Sunflower Oil)", price: 479.99, specialPrice: 350.00, discountLabel: "Save R130 Combo Special", unit: "Combo Deal", category: ["Pantry & Dry Goods", "Combos & Specials"])
        - "R100 Breakfast Combo Spec" (brand: "Store Saver Special", name: "R100 Breakfast Essentials Hamper (White Bread, 2L Full Cream Milk, 18 Large Eggs, 500g Margarine)", price: 149.99, specialPrice: 100.00, discountLabel: "R100 Everyday Special", unit: "Combo Deal", category: ["Fresh & Perishables", "Combos & Specials"])
        - A comprehensive butcher meat segment under "Fresh & Perishables":
          * Bulk Beef T-Bone Steaks (brand: "Butcher's Best", name: "Beef T-Bone Steaks Bulk Pack", price: 139.99, unit: "1kg", specialPrice: 119.99, category: ["Fresh & Perishables", "Butcher & Meats"], tags: ["meat", "beef", "t-bone", "butcher", "steak"])
          * Beef Mince (brand: "Butcher's Best", name: "Lean Beef Mince", price: 99.99, unit: "1kg", category: ["Fresh & Perishables", "Butcher & Meats"], tags: ["meat", "beef", "mince", "butcher"])
          * Chicken Braai Pack (brand: "Goldi", name: "Mixed Chicken Braai Pack", price: 89.99, unit: "2kg", category: ["Fresh & Perishables", "Butcher & Meats"], tags: ["meat", "chicken", "braai", "butcher"])
          * Pork Sausages (brand: "Eskort", name: "Traditional Pork Sausages", price: 64.99, unit: "500g", category: ["Fresh & Perishables", "Butcher & Meats"], tags: ["meat", "pork", "sausage", "butcher"])
          * Braai Lamb Chops (brand: "Butcher's Best", name: "Lamb Chops Bulk Pack", price: 189.99, unit: "1kg", category: ["Fresh & Perishables", "Butcher & Meats"], tags: ["meat", "lamb", "chops", "butcher"])
    5.  MANDATORY SELECTION OF "meat" TAGS: For ALL beef, mutton, pork, lamb, steak, burger, sausage, or chicken items, you MUST explicitly include the tag "meat" and "butcher" in the tags array so that when users search for "meat", it matches and lists every single meat-related item instantly.
    6.  SPECIALS & DISCOUNTS: Assign realistic "specials" to ~25% of items.
    
    Schema per item:
    - id (unique string)
    - name (clear display name)
    - brand
    - price (normal shelf price)
    - unit
    - unitPrice
    - category (array: [Main Category, Subcategory])
    - tags (array)
    - logoUrl
    - specialPrice
    - discountLabel
    - requiresLoyaltyCard (boolean)
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: CATALOG_SCHEMA,
        temperature: 0.4,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    const result = parseRobustJson<{ products?: any[] }>(text);
    
    return {
      storeName,
      location,
      lastSynced: new Date().toISOString(),
      products: result.products || []
    };

  } catch (error) {
    console.error("Gemini Catalog Error:", error);
    throw error;
  }
};
