import { useState } from 'react';
import * as vendorApi from '../api/vendor.js';
import { useToast } from '../context/ToastContext.jsx';

export default function VendorDocumentUpload({ requestId, onSuccess }) {
  const { showToast } = useToast();
  const [taxCard, setTaxCard] = useState(null);
  const [logo, setLogo] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e, setFile) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        showToast('❌ Invalid file type. Only images and PDFs allowed.', 'error');
        return;
      }
      // Validate file size (5MB)
      if (file.size > 5 * 1024 * 1024) {
        showToast('❌ File size exceeds 5MB limit.', 'error');
        return;
      }
      setFile(file);
    }
  };

  const handleUpload = async () => {
    if (!taxCard && !logo) {
      showToast('⚠️ Please select at least one file to upload.', 'info');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (taxCard) formData.append('taxCard', taxCard);
      if (logo) formData.append('logo', logo);

      const response = await vendorApi.uploadDocuments(requestId, formData);
      showToast('✅ Documents uploaded successfully!', 'success');
      setTaxCard(null);
      setLogo(null);
      if (onSuccess) onSuccess(response);
    } catch (err) {
      showToast('❌ ' + (err?.response?.data?.message || 'Upload failed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: '12px' }}>
      <h4>Upload Company Documents 📄</h4>
      <p style={{ fontSize: '0.9em', color: '#666' }}>
        Upload your tax card and/or company logo to prove company validity.
      </p>

      <div style={{ display: 'grid', gap: '12px', marginBottom: '12px' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>
            Tax Card
            {taxCard && <span style={{ color: '#28a745' }}> ✓ {taxCard.name}</span>}
          </label>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => handleFileChange(e, setTaxCard)}
            style={{
              display: 'block',
              width: '100%',
              padding: '8px',
              borderRadius: '4px',
              border: '1px solid #ccc',
              cursor: 'pointer'
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>
            Company Logo
            {logo && <span style={{ color: '#28a745' }}> ✓ {logo.name}</span>}
          </label>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => handleFileChange(e, setLogo)}
            style={{
              display: 'block',
              width: '100%',
              padding: '8px',
              borderRadius: '4px',
              border: '1px solid #ccc',
              cursor: 'pointer'
            }}
          />
        </div>
      </div>

      <button 
        onClick={handleUpload}
        disabled={loading}
        style={{
          padding: '10px 20px',
          backgroundColor: loading ? '#ccc' : '#007bff',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: loading ? 'not-allowed' : 'pointer',
          fontSize: '1em'
        }}
      >
        {loading ? 'Uploading...' : 'Upload Documents'}
      </button>

    </div>
  );
}
