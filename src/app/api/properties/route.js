import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { extractTextFromPDF } from '@/lib/pdf-extract';

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('properties')
    .select('*, property_images(*)')
    .order('created_at', { ascending: false });
  return NextResponse.json(data || []);
}

export async function POST(request) {
  const supabase = getSupabaseAdmin();
  const formData = await request.formData();

  // Extract fields
  const propertyData = {
    title: formData.get('title'),
    locality: formData.get('locality'),
    price: parseFloat(formData.get('price')),
    bhk_config: formData.get('bhk_config'),
    carpet_area: formData.get('carpet_area') ? parseFloat(formData.get('carpet_area')) : null,
    carpet_area_unit: formData.get('carpet_area_unit') || 'sq ft',
    status: formData.get('status') || 'Available',
    possession_date: formData.get('possession_date') || null,
    description: formData.get('description') || null,
    video_caption: formData.get('video_caption') || null,
  };

  let brochureExtractionFailed = false;

  // Handle brochure PDF
  const brochure = formData.get('brochure');
  if (brochure && brochure.size > 0) {
    const buffer = Buffer.from(await brochure.arrayBuffer());

    // Upload to storage
    const brochurePath = `brochures/${Date.now()}_${brochure.name}`;
    await supabase.storage.from('property-brochures').upload(brochurePath, buffer, {
      contentType: 'application/pdf',
    });
    propertyData.brochure_url = brochurePath;

    // Extract text
    const { text, failed } = await extractTextFromPDF(buffer);
    propertyData.brochure_text = text;
    propertyData.brochure_extraction_failed = failed;
    brochureExtractionFailed = failed;
  }

  // Handle video
  const video = formData.get('video');
  if (video && video.size > 0) {
    const buffer = Buffer.from(await video.arrayBuffer());
    const videoPath = `videos/${Date.now()}_${video.name}`;
    await supabase.storage.from('property-videos').upload(videoPath, buffer, {
      contentType: video.type,
    });
    const { data: urlData } = supabase.storage.from('property-videos').getPublicUrl(videoPath);
    propertyData.video_url = urlData.publicUrl;
  }

  // Create property
  const { data: property, error } = await supabase
    .from('properties')
    .insert(propertyData)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Handle images
  const imageFiles = formData.getAll('images');
  const heroIndex = parseInt(formData.get('hero_index') || '0');

  if (imageFiles.length > 0) {
    for (let i = 0; i < imageFiles.length; i++) {
      const img = imageFiles[i];
      if (!img.size) continue;

      const buffer = Buffer.from(await img.arrayBuffer());
      const imgPath = `properties/${property.id}/${Date.now()}_${i}_${img.name}`;

      await supabase.storage.from('property-images').upload(imgPath, buffer, {
        contentType: img.type,
      });

      const { data: urlData } = supabase.storage.from('property-images').getPublicUrl(imgPath);

      await supabase.from('property_images').insert({
        property_id: property.id,
        image_url: urlData.publicUrl,
        storage_path: imgPath,
        is_hero: i === heroIndex,
        display_order: i,
      });
    }
  }

  return NextResponse.json({ ...property, brochure_extraction_failed: brochureExtractionFailed });
}
