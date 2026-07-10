import { getSupabaseAdmin } from './supabase';

// Match properties from DB based on client preferences
// Direct SQL query — no RAG, no embeddings, no hallucination risk
export async function matchProperties(area, bhk, budget) {
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from('properties')
    .select('*, property_images(*)')
    .eq('status', 'Available');

  // Area filter (case-insensitive partial match)
  if (area) {
    query = query.ilike('locality', `%${area}%`);
  }

  // BHK filter
  if (bhk) {
    query = query.ilike('bhk_config', `%${bhk}%`);
  }

  const { data: properties, error } = await query.order('price', { ascending: true });

  if (error) {
    console.error('Property matching error:', error);
    return [];
  }

  if (!properties || properties.length === 0) return [];

  // If no budget, return first 4-5
  if (!budget) return properties.slice(0, 5);

  // Budget-based ranking: sort by distance from budget
  const budgetNum = parseFloat(budget);
  const sorted = properties.sort((a, b) =>
    Math.abs(a.price - budgetNum) - Math.abs(b.price - budgetNum)
  );

  // Preferred split: 2 below + 2 above (flexible fill)
  const below = sorted.filter(p => p.price <= budgetNum);
  const above = sorted.filter(p => p.price > budgetNum);

  let results = [];
  // Take up to 2 from below
  results.push(...below.slice(0, 2));
  // Take up to 2 from above
  results.push(...above.slice(0, 2));

  // Flexible fill if one side is short
  if (results.length < 4) {
    const remaining = sorted.filter(p => !results.find(r => r.id === p.id));
    results.push(...remaining.slice(0, 4 - results.length));
  }

  // Cap at 5
  return results.slice(0, 5);
}

// Log unmet demand when zero matches found
export async function logUnmetDemand(chatId, area, budget, bhk) {
  const supabase = getSupabaseAdmin();
  await supabase.from('unmet_demand').insert({
    chat_id: chatId,
    requested_area: area,
    requested_budget: budget,
    requested_bhk: bhk,
  });
}

// Get single property with all images
export async function getPropertyById(propertyId) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('properties')
    .select('*, property_images(*)')
    .eq('id', propertyId)
    .single();

  if (error) return null;
  return data;
}

// Get hero image for a property
export function getHeroImage(property) {
  if (!property.property_images) return null;
  return property.property_images.find(img => img.is_hero) || property.property_images[0] || null;
}

// Get gallery images (non-hero) in batches
export function getGalleryImages(property, batch = 0, batchSize = 3) {
  if (!property.property_images) return [];
  const gallery = property.property_images
    .filter(img => !img.is_hero)
    .sort((a, b) => a.display_order - b.display_order);
  const start = batch * batchSize;
  return {
    images: gallery.slice(start, start + batchSize),
    hasMore: gallery.length > start + batchSize,
    total: gallery.length,
  };
}

// Format property for WhatsApp list message
export function formatPropertyListItem(property) {
  return {
    id: property.id,
    title: `${property.bhk_config} - ${property.title}`.slice(0, 24), // WhatsApp 24-char limit
    description: `₹${Number(property.price).toLocaleString('en-IN')} | ${property.locality}`.slice(0, 72), // 72-char limit
  };
}

// Format property facts as text (literal, no translation)
export function formatPropertyFacts(property) {
  const lines = [
    `🏠 *${property.title}*`,
    `📍 ${property.locality}`,
    `💰 ₹${Number(property.price).toLocaleString('en-IN')}`,
    `🏗️ ${property.bhk_config}`,
  ];
  if (property.carpet_area) {
    lines.push(`📐 ${property.carpet_area} ${property.carpet_area_unit || 'sq ft'}`);
  }
  lines.push(`📋 Status: ${property.status}`);
  if (property.possession_date) {
    lines.push(`📅 Possession: ${property.possession_date}`);
  }
  if (property.description) {
    lines.push(`\n${property.description}`);
  }
  return lines.join('\n');
}
