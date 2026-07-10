import { getSupabaseAdmin } from '@/lib/supabase';
import Link from 'next/link';
import { Building2, Plus, MapPin, Maximize2, AlertTriangle } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function PropertiesPage() {
  const supabase = getSupabaseAdmin();

  const { data: properties } = await supabase
    .from('properties')
    .select('*, property_images(*)')
    .order('created_at', { ascending: false });

  const propertyIds = (properties || []).map(p => p.id);

  const { data: activeChats } = propertyIds.length > 0
    ? await supabase.from('chats').select('current_property_id').in('current_property_id', propertyIds).not('status', 'eq', 'Idle 24h+')
    : { data: [] };

  const today = new Date().toISOString().split('T')[0];
  const { data: upcomingMeetings } = propertyIds.length > 0
    ? await supabase.from('meetings').select('property_id').in('property_id', propertyIds).gte('meeting_date', today).in('status', ['confirmed', 'pending'])
    : { data: [] };

  const activePropIds = new Set((activeChats || []).map(c => c.current_property_id));
  const meetingPropIds = new Set((upcomingMeetings || []).map(m => m.property_id));

  const statusConfig = {
    'Available': 'badge-success',
    'Sold': 'badge-danger',
    'On Hold': 'badge-warning',
  };

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-8">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h1>Properties</h1>
          <p>The AI&apos;s single source of truth — manage all listings here</p>
        </div>
        <Link href="/dashboard/properties/new" className="btn btn-primary">
          <Plus size={16} /> Add Property
        </Link>
      </div>

      <div className="property-grid">
        {(properties || []).map(prop => {
          const hero = prop.property_images?.find(i => i.is_hero) || prop.property_images?.[0];
          const hasActiveChat = activePropIds.has(prop.id);
          const hasUpcomingMeeting = meetingPropIds.has(prop.id);

          return (
            <Link href={`/dashboard/properties/${prop.id}`} key={prop.id} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="property-card">
                {hero ? (
                  <img className="property-card-image" src={hero.image_url} alt={prop.title} />
                ) : (
                  <div className="property-card-image" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Building2 size={40} style={{ color: 'var(--text-dim)', opacity: 0.3 }} />
                  </div>
                )}
                <div className="property-card-body">
                  <div className="property-card-title">{prop.title}</div>
                  <div className="property-card-price">₹{Number(prop.price).toLocaleString('en-IN')}</div>
                  <div className="property-card-meta">
                    <span className="property-card-meta-item"><MapPin size={14} /> {prop.locality}</span>
                    <span className="property-card-meta-item"><Building2 size={14} /> {prop.bhk_config}</span>
                    {prop.carpet_area && <span className="property-card-meta-item"><Maximize2 size={14} /> {prop.carpet_area} {prop.carpet_area_unit}</span>}
                  </div>
                  <div className="flex gap-2">
                    <span className={`badge ${statusConfig[prop.status]}`}>{prop.status}</span>
                    {prop.brochure_extraction_failed && (
                      <span className="badge badge-warning"><AlertTriangle size={11} /> No brochure text</span>
                    )}
                  </div>
                  {(hasActiveChat || hasUpcomingMeeting) && (
                    <div className="alert alert-danger mt-2" style={{ marginBottom: 0, padding: '8px 12px', fontSize: '12px' }}>
                      <AlertTriangle size={14} />
                      {hasActiveChat && 'Active conversation'}{hasActiveChat && hasUpcomingMeeting && ' + '}{hasUpcomingMeeting && 'Upcoming visit'}
                    </div>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
        {(!properties || properties.length === 0) && (
          <div className="empty-state" style={{ gridColumn: '1/-1' }}>
            <Building2 className="empty-state-icon" />
            <p>No properties yet. Add your first property to get started.</p>
            <Link href="/dashboard/properties/new" className="btn btn-primary"><Plus size={16} /> Add Property</Link>
          </div>
        )}
      </div>
    </div>
  );
}
