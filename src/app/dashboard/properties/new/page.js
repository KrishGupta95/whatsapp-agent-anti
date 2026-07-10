'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, ImagePlus, FileText, Video, X } from 'lucide-react';

export default function NewPropertyPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '', locality: '', price: '', bhk_config: '',
    carpet_area: '', carpet_area_unit: 'sq ft',
    status: 'Available', possession_date: '',
    description: '', video_caption: '',
  });
  const [images, setImages] = useState([]);
  const [brochure, setBrochure] = useState(null);
  const [video, setVideo] = useState(null);
  const [brochureWarning, setBrochureWarning] = useState('');

  function handleChange(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    const formData = new FormData();
    Object.entries(form).forEach(([k, v]) => formData.append(k, v));
    images.forEach((img, i) => {
      formData.append('images', img.file);
      if (img.isHero) formData.append('hero_index', i.toString());
    });
    if (brochure) formData.append('brochure', brochure);
    if (video) formData.append('video', video);

    const res = await fetch('/api/properties', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.brochure_extraction_failed) {
      setBrochureWarning('No text could be extracted from this brochure — please add key details manually in the description.');
    }
    if (res.ok) { router.push('/dashboard/properties'); router.refresh(); }
    setSaving(false);
  }

  function addImages(e) {
    const files = Array.from(e.target.files);
    const newImages = files.map((file, i) => ({
      file, preview: URL.createObjectURL(file),
      isHero: images.length === 0 && i === 0,
    }));
    setImages(prev => [...prev, ...newImages]);
  }

  function setHero(index) { setImages(prev => prev.map((img, i) => ({ ...img, isHero: i === index }))); }
  function removeImage(index) { setImages(prev => prev.filter((_, i) => i !== index)); }

  return (
    <div className="animate-in">
      <div className="page-header">
        <h1>Add New Property</h1>
        <p>All fields are used by the AI exactly as entered — never translated or modified</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title"><FileText className="card-title-icon" size={18} /> Basic Information</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label>Title / Project Name *</label>
              <input className="form-input" value={form.title} onChange={e => handleChange('title', e.target.value)} required placeholder="e.g. Prestige Lakeside" />
            </div>
            <div className="form-group">
              <label>Locality / Area *</label>
              <input className="form-input" value={form.locality} onChange={e => handleChange('locality', e.target.value)} required placeholder="e.g. Bandra West" />
            </div>
            <div className="form-group">
              <label>Price (₹) *</label>
              <input className="form-input" type="number" value={form.price} onChange={e => handleChange('price', e.target.value)} required placeholder="e.g. 8500000" />
            </div>
            <div className="form-group">
              <label>BHK / Config *</label>
              <input className="form-input" value={form.bhk_config} onChange={e => handleChange('bhk_config', e.target.value)} required placeholder="e.g. 3BHK" />
            </div>
            <div className="form-group">
              <label>Carpet Area</label>
              <div className="flex gap-2">
                <input className="form-input" type="number" value={form.carpet_area} onChange={e => handleChange('carpet_area', e.target.value)} placeholder="e.g. 850" />
                <select className="form-select" style={{ width: '120px' }} value={form.carpet_area_unit} onChange={e => handleChange('carpet_area_unit', e.target.value)}>
                  <option>sq ft</option>
                  <option>sq m</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Status *</label>
              <select className="form-select" value={form.status} onChange={e => handleChange('status', e.target.value)}>
                <option>Available</option>
                <option>Sold</option>
                <option>On Hold</option>
              </select>
            </div>
            <div className="form-group">
              <label>Possession Date</label>
              <input className="form-input" value={form.possession_date} onChange={e => handleChange('possession_date', e.target.value)} placeholder="e.g. Dec 2025 or Ready to Move" />
            </div>
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea className="form-textarea" value={form.description} onChange={e => handleChange('description', e.target.value)} placeholder="Property description — the ONLY field the AI may translate for the client's language" />
          </div>
        </div>

        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title"><ImagePlus className="card-title-icon" size={18} /> Images</div>
          </div>
          <p className="text-sm text-muted mb-4">Click an image to set it as Hero. The hero image is sent first when a client selects this property.</p>
          <div className="image-grid mb-4">
            {images.map((img, i) => (
              <div key={i} className={`image-thumb ${img.isHero ? 'is-hero' : ''}`} onClick={() => setHero(i)}>
                <img src={img.preview} alt={`Property image ${i + 1}`} />
                {img.isHero && <span className="hero-badge">HERO</span>}
                <button type="button" className="remove-btn" onClick={(e) => { e.stopPropagation(); removeImage(i); }}>
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
          <label className="upload-area cursor-pointer">
            <input type="file" accept="image/*" multiple onChange={addImages} style={{ display: 'none' }} />
            <Upload size={24} />
            Click to upload images
          </label>
        </div>

        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title"><FileText className="card-title-icon" size={18} /> Brochure (PDF)</div>
          </div>
          <p className="text-sm text-muted mb-4">Text is extracted once at upload. Gemini reads this text, not images inside the PDF.</p>
          {brochureWarning && <div className="alert alert-warning"><AlertTriangle size={16} /> {brochureWarning}</div>}
          <label className="upload-area cursor-pointer">
            <input type="file" accept=".pdf" onChange={e => setBrochure(e.target.files[0])} style={{ display: 'none' }} />
            <Upload size={24} />
            {brochure ? brochure.name : 'Click to upload PDF brochure'}
          </label>
        </div>

        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title"><Video className="card-title-icon" size={18} /> Video (Optional)</div>
          </div>
          <p className="text-sm text-muted mb-4">AI uses only the caption below, not the video content itself.</p>
          <label className="upload-area cursor-pointer mb-4">
            <input type="file" accept="video/*" onChange={e => setVideo(e.target.files[0])} style={{ display: 'none' }} />
            <Upload size={24} />
            {video ? video.name : 'Click to upload video'}
          </label>
          <div className="form-group">
            <label>Video Caption / Description</label>
            <textarea className="form-textarea" style={{ minHeight: '80px' }} value={form.video_caption} onChange={e => handleChange('video_caption', e.target.value)} placeholder="Manually describe what's in the video — AI uses this text only" />
          </div>
        </div>

        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Creating...' : 'Create Property'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => router.back()}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
