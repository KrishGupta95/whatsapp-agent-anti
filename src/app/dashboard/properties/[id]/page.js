'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Trash2, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

export default function EditPropertyPage({ params }) {
  const { id } = params;
  const router = useRouter();
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [warning, setWarning] = useState('');

  useEffect(() => {
    fetch(`/api/properties/${id}`)
      .then(r => r.json())
      .then(data => { setProperty(data); setLoading(false); });
  }, [id]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch(`/api/properties/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(property),
    });
    const data = await res.json();
    if (data.warning) setWarning(data.warning);
    else { router.push('/dashboard/properties'); router.refresh(); }
    setSaving(false);
  }

  async function handleDelete() {
    if (!confirm('Delete this property? This cannot be undone.')) return;
    await fetch(`/api/properties/${id}`, { method: 'DELETE' });
    router.push('/dashboard/properties');
    router.refresh();
  }

  async function setHero(imageId) {
    await fetch(`/api/properties/${id}/hero`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_id: imageId }),
    });
    const res = await fetch(`/api/properties/${id}`);
    setProperty(await res.json());
  }

  if (loading) return <div className="empty-state"><p>Loading property...</p></div>;
  if (!property) return <div className="empty-state"><p>Property not found</p></div>;

  function handleChange(field, value) {
    setProperty(prev => ({ ...prev, [field]: value }));
  }

  return (
    <div className="animate-in">
      <div className="mb-4">
        <Link href="/dashboard/properties" className="btn btn-ghost btn-sm" style={{ display: 'inline-flex' }}>
          <ArrowLeft size={14} /> Back to Properties
        </Link>
      </div>

      <div className="page-header">
        <h1>{property.title}</h1>
        <p>Edit property details</p>
      </div>

      {warning && (
        <div className="alert alert-danger mb-4">
          <AlertTriangle size={16} />
          <span style={{ flex: 1 }}>{warning}</span>
          <button className="btn btn-sm btn-secondary" onClick={() => { setWarning(''); router.push('/dashboard/properties'); router.refresh(); }}>
            Proceed Anyway
          </button>
        </div>
      )}

      {property.brochure_extraction_failed && (
        <div className="alert alert-warning mb-4">
          <AlertTriangle size={16} /> No text could be extracted from this brochure — please add key details manually in the description field.
        </div>
      )}

      <form onSubmit={handleSave}>
        <div className="card mb-6">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label>Title *</label>
              <input className="form-input" value={property.title} onChange={e => handleChange('title', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Locality *</label>
              <input className="form-input" value={property.locality} onChange={e => handleChange('locality', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Price (₹) *</label>
              <input className="form-input" type="number" value={property.price} onChange={e => handleChange('price', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>BHK *</label>
              <input className="form-input" value={property.bhk_config} onChange={e => handleChange('bhk_config', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Carpet Area</label>
              <div className="flex gap-2">
                <input className="form-input" type="number" value={property.carpet_area || ''} onChange={e => handleChange('carpet_area', e.target.value)} />
                <select className="form-select" style={{ width: '120px' }} value={property.carpet_area_unit} onChange={e => handleChange('carpet_area_unit', e.target.value)}>
                  <option>sq ft</option>
                  <option>sq m</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Status *</label>
              <select className="form-select" value={property.status} onChange={e => handleChange('status', e.target.value)}>
                <option>Available</option>
                <option>Sold</option>
                <option>On Hold</option>
              </select>
            </div>
            <div className="form-group">
              <label>Possession Date</label>
              <input className="form-input" value={property.possession_date || ''} onChange={e => handleChange('possession_date', e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea className="form-textarea" value={property.description || ''} onChange={e => handleChange('description', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Video Caption</label>
            <textarea className="form-textarea" style={{ minHeight: '80px' }} value={property.video_caption || ''} onChange={e => handleChange('video_caption', e.target.value)} />
          </div>
        </div>

        {property.property_images?.length > 0 && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">Images — click to set Hero</div>
            </div>
            <div className="image-grid">
              {property.property_images.map(img => (
                <div key={img.id} className={`image-thumb ${img.is_hero ? 'is-hero' : ''}`} onClick={() => setHero(img.id)}>
                  <img src={img.image_url} alt="Property" />
                  {img.is_hero && <span className="hero-badge">HERO</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Update Property'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => router.back()}>Cancel</button>
          <div style={{ marginLeft: 'auto' }}>
            <button type="button" className="btn btn-danger" onClick={handleDelete}>
              <Trash2 size={15} /> Delete
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
