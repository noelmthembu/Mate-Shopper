import { ShoppingListSummary, StoreCache, ShoppingListItem, AlternativeItem, ProductCatalogItem, PriorityLevel } from "../types";

/**
 * Clean and split text into tokens
 */
const tokenize = (text: string): string[] => {
  return text
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
    .split(/\s+/)
    .filter(token => token.length > 0);
};

/**
 * Fuzzy local index search using token overlaps and weighting scores.
 * Replicates semantic AI lookups fully offline.
 */
const searchLocalCatalogFuzzy = (
  query: string, 
  cache: StoreCache,
  thoughts: string[]
): { product: ProductCatalogItem; score: number } | null => {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return null;

  thoughts.push(`[Offline Search] Scoring match scores for query text "${query}" against ${cache.products.length} products`);

  let bestMatch: ProductCatalogItem | null = null;
  let highestScore = 0;

  for (const product of cache.products) {
    let score = 0;
    const nameLower = product.name.toLowerCase();
    const brandLower = product.brand.toLowerCase();
    const catLower = product.category.join(" ").toLowerCase();

    // Exact name match
    if (nameLower === query.toLowerCase().trim()) {
      score += 25;
    }

    // Exact brand match
    if (brandLower === query.toLowerCase().trim()) {
      score += 15;
    }

    // Score token overlaps
    for (const token of queryTokens) {
      if (nameLower.includes(token)) {
        score += 5;
        // Prefix/Whole word premium
        if (nameLower.startsWith(token) || nameLower.split(/\s+/).includes(token)) {
          score += 3;
        }
      }
      if (brandLower.includes(token)) {
        score += 4;
      }
      if (catLower.includes(token)) {
        score += 2;
      }
    }

    // Apply multiplier if discount is available (simulate promotional bias)
    if (product.specialPrice && score > 0) {
      score += 2;
    }

    if (score > highestScore) {
      highestScore = score;
      bestMatch = product;
    }
  }

  if (bestMatch && highestScore > 3) {
    thoughts.push(`[Offline Search] Best product selected: "${bestMatch.name}" by ${bestMatch.brand} (Score: ${highestScore})`);
    return { product: bestMatch, score: highestScore };
  }

  thoughts.push(`[Offline Search] No strong profile matched in database for "${query}". Reverting to customized entry.`);
  return null;
};

/**
 * Finds up to 3 cheaper options in same category offline
 */
const findOfflineAlternatives = (item: ShoppingListItem, cache: StoreCache): AlternativeItem[] => {
  const itemEffective = item.specialPrice || item.price;
  const itemUnitCost = item.unitPrice || (itemEffective / item.quantity);

  const sameCategory = cache.products.filter(p => {
    const isDifferent = p.id !== item.itemId && p.name.toLowerCase() !== item.name.toLowerCase();
    // Check overlapping categories
    const categoryMatch = p.category.some(c => item.category.includes(c));
    const pEffective = p.specialPrice || p.price;
    const isCheaper = pEffective < itemEffective || p.unitPrice < itemUnitCost;
    return isDifferent && categoryMatch && isCheaper;
  });

  return sameCategory
    .map(p => {
      const pEffective = p.specialPrice || p.price;
      const savings = itemEffective - (pEffective * item.quantity);
      const savingsPercent = Math.round((savings / itemEffective) * 100);

      // Create synthetic matching ShoppingListItem for option
      const altItem: ShoppingListItem = {
        itemId: p.id,
        name: p.name,
        brand: p.brand,
        quantity: item.quantity,
        unit: p.unit,
        category: p.category,
        priority: item.priority,
        price: p.price * item.quantity,
        unitPrice: p.unitPrice,
        currency: item.currency || "R",
        priceSource: 'local_cache',
        priceConfidence: 'High',
        lastUpdated: new Date().toISOString(),
        logoBase64: p.logoBase64,
        logoUrl: p.logoUrl,
        specialPrice: p.specialPrice ? p.specialPrice * item.quantity : undefined,
        discountLabel: p.discountLabel,
        requiresLoyaltyCard: p.requiresLoyaltyCard
      };

      return {
        forItemId: item.itemId,
        altItem,
        savings,
        savingsPercent,
        sameStore: true,
        reason: p.discountLabel ? `Special offer: ${p.discountLabel} (Saves R${savings.toFixed(2)})` : `Lower unit price alternative (Saves R${savings.toFixed(2)})`
      };
    })
    .filter(alt => alt.savings > 0)
    .sort((a, b) => b.savings - a.savings)
    .slice(0, 3);
};

/**
 * Main offline NLP controller.
 * Understands multi-line requests, item addition with fuzzy searching, item deletion, budget changes, priorities, and alternatives.
 */
export const processOfflineRequest = async (
  currentSummary: ShoppingListSummary, 
  userPrompt: string, 
  cache: StoreCache
): Promise<ShoppingListSummary> => {
  const summary: ShoppingListSummary = JSON.parse(JSON.stringify(currentSummary));
  const thoughts: string[] = [];
  
  thoughts.push(`[Service Started] ShopMate Local AI Engine running (Offline Status detected)`);
  thoughts.push(`[Environment] Catalog loaded for "${cache.storeName}" in "${cache.location}" with ${cache.products.length} products`);

  // Split multi-action prompts by separators like "and Also", "then", or commas
  const rawCommands = userPrompt
    .split(/(?:and\s+also|then|,|&&|\band\b)/gi)
    .map(cmd => cmd.trim())
    .filter(cmd => cmd.length > 0);

  thoughts.push(`[NLP Tokenizer] Query split into ${rawCommands.length} sub-instruction(s): ${JSON.stringify(rawCommands)}`);

  for (const cmd of rawCommands) {
    const cmdLower = cmd.toLowerCase();

    // 1) Set Budget Command
    const budgetMatch = cmdLower.match(/(?:set|change|update|make)?\s*budget\s*(?:to|is|=)?\s*r?\$?\s*(\d+)/i);
    if (budgetMatch) {
      const newBudget = parseInt(budgetMatch[1], 10);
      summary.budget = newBudget;
      thoughts.push(`[Interpreter] Matched "Set Budget" rule -> Setting budget limit to R${newBudget}`);
      continue;
    }

    // 2) Reset or Clear list
    if (cmdLower.match(/(?:clear|reset|empty|delete|wipe)\s+(?:list|items|all|cart)/i)) {
      summary.items = [];
      summary.alternatives = [];
      thoughts.push(`[Interpreter] Matched "Clear List" rule -> Emptying shopping basket fully`);
      continue;
    }

    // 3) Set Priority level
    const priorityMatch = cmdLower.match(/(?:set|change|make)\s+(.+?)\s+(?:priority\s+to\s+|to\s+)?(essential|high|normal|low)/i);
    if (priorityMatch) {
      const targetName = priorityMatch[1].trim().toLowerCase();
      const level = priorityMatch[2].trim().toLowerCase() as PriorityLevel;
      
      let matchedCount = 0;
      summary.items.forEach(item => {
        if (item.name.toLowerCase().includes(targetName) || (item.brand && item.brand.toLowerCase().includes(targetName))) {
          item.priority = level;
          matchedCount++;
        }
      });

      if (matchedCount > 0) {
        thoughts.push(`[Interpreter] Matched "Modify Priority" rule -> Set priority to "${level}" for list matches of "${targetName}" (${matchedCount} item(s))`);
      } else {
        thoughts.push(`[Interpreter] Priority adjustment requested for "${targetName}" but item is not currently on your list`);
      }
      continue;
    }

    // 4) Find alternatives explicitly
    const findAltMatch = cmdLower.match(/(?:find\s+)?(?:cheaper\s+options?|cheaper|alternatives?)\s+(?:for\s+)?(.+)/i);
    if (findAltMatch) {
      const targetName = findAltMatch[1].trim().toLowerCase();
      const item = summary.items.find(i => i.name.toLowerCase().includes(targetName));
      if (item) {
        thoughts.push(`[Interpreter] Matched "Alternative Finder" rule -> Scanning catalogs for replacement items for "${item.name}"`);
        const alts = findOfflineAlternatives(item, cache);
        summary.alternatives = [...summary.alternatives.filter(a => a.forItemId !== item.itemId), ...alts];
      } else {
        thoughts.push(`[Interpreter] Alternative requested for "${targetName}" but it is not currently on your list`);
      }
      continue;
    }

    // 5) Remove / delete item
    const removeMatch = cmdLower.match(/^(?:remove|delete|discard|sub)\s+(?:(\d+)\s+)?(.+)/i);
    if (removeMatch) {
      const targetName = removeMatch[2].trim().toLowerCase();
      const prevCount = summary.items.length;
      summary.items = summary.items.filter(i => !i.name.toLowerCase().includes(targetName) && (!i.brand || !i.brand.toLowerCase().includes(targetName)));
      const removedCount = prevCount - summary.items.length;
      summary.alternatives = summary.alternatives.filter(alt => summary.items.some(i => i.itemId === alt.forItemId));
      thoughts.push(`[Interpreter] Matched "Remove Item" rule -> Deleting matching items for "${targetName}" (${removedCount} item(s) evicted)`);
      continue;
    }

    // 6) Add item (or fallback to generic item addition)
    // Extract quantitites like "Add 2 milk" or "3 apples"
    const addMatch = cmdLower.match(/^(?:add|buy|get|need)?\s*(?:(\d+)(?:x|\s+))?(.+)/i);
    if (addMatch) {
      const quantity = addMatch[1] ? parseInt(addMatch[1], 10) : 1;
      const itemName = addMatch[2].replace(/^(?:add|buy|get|need)\s+/g, "").trim();

      if (!itemName) continue;

      // Fuzzy lookup on stored cache
      const searchResult = searchLocalCatalogFuzzy(itemName, cache, thoughts);

      let newItem: ShoppingListItem;

      if (searchResult) {
        const product = searchResult.product;
        newItem = {
          itemId: product.id + "_" + Date.now().toString(),
          name: product.name,
          brand: product.brand,
          quantity: quantity,
          unit: product.unit,
          category: product.category,
          priority: 'normal',
          price: product.price * quantity,
          unitPrice: product.unitPrice,
          currency: "R",
          priceSource: 'local_cache',
          priceConfidence: 'High',
          lastUpdated: new Date().toISOString(),
          logoBase64: product.logoBase64,
          logoUrl: product.logoUrl,
          specialPrice: product.specialPrice ? product.specialPrice * quantity : undefined,
          discountLabel: product.discountLabel,
          requiresLoyaltyCard: product.requiresLoyaltyCard
        };
        thoughts.push(`[Interpreter] Added catalog item: "${product.name}" (${quantity}x) @ R${product.price} each (Offline Cache matched)`);
      } else {
        // Create custom offline user-defined item
        newItem = {
          itemId: "custom_" + Date.now().toString(),
          name: itemName.charAt(0).toUpperCase() + itemName.slice(1),
          brand: "User Custom",
          quantity: quantity,
          unit: "each",
          category: ["Uncategorized"],
          priority: 'normal',
          price: 0, // No price in local catalog
          unitPrice: 0,
          currency: "R",
          priceSource: 'user_input',
          priceConfidence: 'Low',
          lastUpdated: new Date().toISOString()
        };
        thoughts.push(`[Interpreter] Created custom item: "${newItem.name}" (${quantity}x). Cost estimates set to R0.00 since not matched in offline catalog.`);
      }

      summary.items.push(newItem);
    }
  }

  // Recalculate totals
  summary.subtotal = summary.items.reduce((sum, item) => {
    const effectivePrice = item.specialPrice !== undefined ? item.specialPrice : item.price;
    return sum + effectivePrice;
  }, 0);
  summary.remaining = summary.budget - summary.subtotal;

  const usagePercent = summary.subtotal / summary.budget;
  if (usagePercent >= 0.95) {
    summary.thresholdState = 'critical';
  } else if (usagePercent >= 0.8) {
    summary.thresholdState = 'warning';
  } else {
    summary.thresholdState = 'ok';
  }

  thoughts.push(`[Calculations] Subtotal: R${summary.subtotal.toFixed(2)}, Remaining: R${summary.remaining.toFixed(2)}, Budget Usage: ${(usagePercent * 100).toFixed(0)}%`);

  // Auto-find alternatives for warning/critical thresholds
  if (summary.thresholdState !== 'ok') {
    thoughts.push(`[Optimizer] Budget threshold matches ${summary.thresholdState === 'critical' ? 'CRITICAL (>=95%)' : 'WARNING (>=80%)'}. Autodetecting same-store specials & savings...`);
    
    // Clear old auto-alternatives first
    const autoAlts: AlternativeItem[] = [];
    summary.items.forEach(item => {
      const alts = findOfflineAlternatives(item, cache);
      autoAlts.push(...alts);
    });

    summary.alternatives = autoAlts;
    thoughts.push(`[Optimizer] Identified ${autoAlts.length} saving opportunities in offline catalog indices.`);
  }

  summary.cachedStale = true; // Mark as offline updated
  summary.alerts = [];
  if (summary.thresholdState === 'warning') {
    summary.alerts.push("Offline mode: Budget tracker exceeded 80%");
  } else if (summary.thresholdState === 'critical') {
    summary.alerts.push("Offline mode alert: Budget tracker critical >= 95%!");
  }

  summary.thoughtSteps = thoughts;
  return summary;
};
