const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');

// Load env vars
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const propertiesData = [
  {
    title: 'The Imperial Heights',
    locality: 'South Bombay',
    price: 125000000,
    bhk_config: '4BHK',
    carpet_area: 3200,
    carpet_area_unit: 'sq ft',
    status: 'Available',
    possession_date: 'Ready to Move',
    description: 'A luxurious 4BHK sky villa offering 360-degree views of the Arabian Sea.',
    brochure_text: `THE IMPERIAL HEIGHTS - SOUTH BOMBAY
Overview: Experience the pinnacle of luxury living in South Bombay. 
Configuration: 4BHK Sky Villas.
Carpet Area: 3200 sq ft.
Price: ₹12.5 Cr onwards.
Amenities: Private plunge pool, double-height ceilings, exclusive access to the 50th-floor club, helipad access, 24/7 concierge, imported Italian marble, automated smart home systems.
Location Advantage: 5 minutes from Marine Drive, 10 minutes from Fort business district. Unobstructed Arabian Sea views.`,
    imageFile: 'luxury_apartment_south_bombay_1783496178270.png'
  },
  {
    title: 'Lodha Bellissimo',
    locality: 'Mahalaxmi',
    price: 85000000,
    bhk_config: '3BHK',
    carpet_area: 2100,
    carpet_area_unit: 'sq ft',
    status: 'Available',
    possession_date: 'Dec 2025',
    description: 'Premium 3BHK residences with sweeping views of the Mahalaxmi Racecourse.',
    brochure_text: `LODHA BELLISSIMO - MAHALAXMI
Overview: Wake up to the lush green expanse of the Mahalaxmi Racecourse.
Configuration: 3BHK Luxury Residences.
Carpet Area: 2100 sq ft.
Price: ₹8.5 Cr.
Amenities: Infinity edge swimming pool, state-of-the-art gymnasium, private theater, European fitted kitchens, floor-to-ceiling windows.
Location Advantage: Walking distance to Mahalaxmi station, close proximity to Lower Parel business hubs and Palladium Mall.`,
    imageFile: 'luxury_apartment_mahalaxmi_1783496188738.png'
  },
  {
    title: 'Rustomjee Crown',
    locality: 'Prabhadevi',
    price: 150000000,
    bhk_config: '5BHK',
    carpet_area: 4500,
    carpet_area_unit: 'sq ft',
    status: 'Available',
    possession_date: 'Ready to Move',
    description: 'Ultra-luxury 5BHK penthouse in the heart of Prabhadevi. Comes fully furnished.',
    brochure_text: `RUSTOMJEE CROWN - PRABHADEVI
Overview: The crown jewel of Mumbai real estate. An ultra-luxury penthouse for the elite.
Configuration: 5BHK Penthouse with Private Terrace.
Carpet Area: 4500 sq ft.
Price: ₹15.0 Cr.
Amenities: Private terrace with infinity pool, dedicated butler service, bespoke imported furniture, walk-in wardrobes, private elevator lobby.
Location Advantage: Located in Prabhadevi, offering stunning views of the Bandra-Worli Sea Link and the Arabian Sea. Close to Siddhivinayak Temple.`,
    imageFile: 'luxury_penthouse_prabhadevi_1783496201434.png'
  },
  {
    title: 'Godrej Platinum',
    locality: 'Vikhroli',
    price: 45000000,
    bhk_config: '3BHK',
    carpet_area: 1400,
    carpet_area_unit: 'sq ft',
    status: 'Available',
    possession_date: 'Ready to Move',
    description: 'A well-designed 3BHK apartment in a green haven with sustainable architecture.',
    brochure_text: `GODREJ PLATINUM - VIKHROLI
Overview: Sustainable luxury living amidst lush greenery.
Configuration: 3BHK Premium Apartments.
Carpet Area: 1400 sq ft.
Price: ₹4.5 Cr.
Amenities: Platinum IGBC rated green building, multi-tier security, tennis courts, clubhouse, solar water heating, EV charging stations.
Location Advantage: Direct access to Eastern Express Highway, close to Godrej One business park.`,
    imageFile: 'green_luxury_vikhroli_1783496213332.png'
  },
  {
    title: 'Hiranandani Atlantis',
    locality: 'Powai',
    price: 62000000,
    bhk_config: '4BHK',
    carpet_area: 1850,
    carpet_area_unit: 'sq ft',
    status: 'Available',
    possession_date: 'March 2026',
    description: 'Spacious 4BHK apartment in Powai\'s premier township with neoclassical architecture.',
    brochure_text: `HIRANANDANI ATLANTIS - POWAI
Overview: Neoclassical luxury in Mumbai's most meticulously planned township.
Configuration: 4BHK Lake-Facing Apartments.
Carpet Area: 1850 sq ft.
Price: ₹6.2 Cr.
Amenities: Heritage-inspired architecture, grand entrance lobby, temperature-controlled pool, squash courts, high-street retail nearby.
Location Advantage: Walk-to-work convenience with Hiranandani Business Park. Views of Powai Lake and Renaissance hotel.`,
    imageFile: null
  }
];

async function run() {
  console.log("Starting demo properties generation...");
  
  // 1. Delete existing properties
  console.log("Cleaning up old properties...");
  await supabase.from('properties').delete().neq('id', '00000000-0000-0000-0000-000000000000');

  // Directory where artifacts are saved
  const artifactsDir = '/Users/krishgupta/.gemini/antigravity-ide/brain/cd33a3c8-c0c4-4a7c-a837-3b81feefca18';
  
  const files = fs.readdirSync(artifactsDir);
  const powaiImage = files.find(f => f.startsWith('classic_luxury_powai') && f.endsWith('.png'));
  if (powaiImage) {
    propertiesData[4].imageFile = powaiImage;
  } else {
    propertiesData[4].imageFile = propertiesData[0].imageFile;
  }

  for (const prop of propertiesData) {
    console.log("Processing " + prop.title + "...");
    
    // Upload image
    const imagePath = path.join(artifactsDir, prop.imageFile);
    let imageUrl = '';
    
    if (fs.existsSync(imagePath)) {
      const fileBuffer = fs.readFileSync(imagePath);
      const fileName = "demo_" + Date.now() + "_" + prop.imageFile;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('property-images')
        .upload(fileName, fileBuffer, {
          contentType: 'image/png',
          upsert: false
        });
        
      if (uploadError) {
        console.error("Error uploading image:", uploadError);
      } else {
        const { data: urlData } = supabase.storage
          .from('property-images')
          .getPublicUrl(fileName);
        imageUrl = urlData.publicUrl;
      }
    } else {
      console.warn("Image not found at " + imagePath);
    }

    // Insert property
    const { data: insertedProp, error: insertError } = await supabase.from('properties')
      .insert({
        title: prop.title,
        locality: prop.locality,
        price: prop.price,
        bhk_config: prop.bhk_config,
        carpet_area: prop.carpet_area,
        carpet_area_unit: prop.carpet_area_unit,
        status: prop.status,
        possession_date: prop.possession_date,
        description: prop.description,
        brochure_text: prop.brochure_text
      })
      .select()
      .single();

    if (insertError) {
      console.error("Error inserting property:", insertError);
      continue;
    }

    // Link image
    if (imageUrl) {
      await supabase.from('property_images').insert({
        property_id: insertedProp.id,
        image_url: imageUrl,
        is_hero: true
      });
      console.log("Successfully added " + prop.title + " with image!");
    } else {
      console.log("Added " + prop.title + " without image.");
    }
  }
  
  console.log("Done generating demo properties!");
}

run();
