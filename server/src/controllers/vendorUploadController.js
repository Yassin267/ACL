import { VendorRequest } from '../models/VendorRequest.js';
import { User } from '../models/User.js';
import fs from 'fs';
import path from 'path';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'vendor-docs');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export async function uploadVendorDocuments(req, res, next) {
  try {
    const { requestId } = req.params;
    const userId = req.user._id;

    // Check if vendor request exists and belongs to the user
    const vendorRequest = await VendorRequest.findById(requestId);
    if (!vendorRequest) {
      return res.status(404).json({ message: 'Vendor request not found' });
    }

    if (!vendorRequest.vendor.equals(userId)) {
      return res.status(403).json({ message: 'Unauthorized: This is not your vendor request' });
    }

    const updatedFields = {};

    // multer.any() yields an array of files
    const files = Array.isArray(req.files) ? req.files : [];

    for (const f of files) {
      const field = f.fieldname;
      const ext = path.extname(f.originalname) || '';
      // tax card
      if (field === 'taxCard') {
        const taxCardFileName = `tax_${requestId}_${Date.now()}${ext}`;
        const taxCardPath = path.join(UPLOAD_DIR, taxCardFileName);
        fs.writeFileSync(taxCardPath, f.buffer);
        updatedFields.taxCardUrl = `/uploads/vendor-docs/${taxCardFileName}`;
        updatedFields.taxCardMeta = {
          url: `/uploads/vendor-docs/${taxCardFileName}`,
          uploadedBy: userId,
          uploadedAt: new Date()
        };
      }
      // logo
      else if (field === 'logo') {
        const logoFileName = `logo_${requestId}_${Date.now()}${ext}`;
        const logoPath = path.join(UPLOAD_DIR, logoFileName);
        fs.writeFileSync(logoPath, f.buffer);
        updatedFields.logoUrl = `/uploads/vendor-docs/${logoFileName}`;
        updatedFields.logoMeta = {
          url: `/uploads/vendor-docs/${logoFileName}`,
          uploadedBy: userId,
          uploadedAt: new Date()
        };
      }
      // attendee ID files: expected fieldname like personId_0, personId_1 or id_0
      else if (/^(personId|idDoc|attendeeId|person_id)_?\d+$/.test(field) || /^personId_\d+$/.test(field)) {
        // try to extract index
        const m = String(field).match(/(\d+)$/);
        if (m) {
          const idx = Number(m[1]);
          const fileName = `id_${requestId}_${idx}_${Date.now()}${ext}`;
          const filePath = path.join(UPLOAD_DIR, fileName);
          fs.writeFileSync(filePath, f.buffer);
          // write into vendorRequest.people[idx].idDocUrl
          if (Array.isArray(vendorRequest.people) && vendorRequest.people[idx]) {
            vendorRequest.people[idx].idDocUrl = `/uploads/vendor-docs/${fileName}`;
            vendorRequest.people[idx].idDocMeta = {
              url: `/uploads/vendor-docs/${fileName}`,
              uploadedBy: userId,
              uploadedAt: new Date()
            };
          }
        }
      }
      // fallback: ignore other fields
    }

    // Apply collected updatedFields
    if (Object.keys(updatedFields).length) {
      Object.assign(vendorRequest, updatedFields);
    }

    // Save vendorRequest (people modifications persisted)
    await vendorRequest.save();

    res.json({ 
      message: 'Documents uploaded successfully',
      vendorRequest
    });
  } catch (e) { 
    next(e); 
  }
}

export async function getVendorDocuments(req, res, next) {
  try {
    const { requestId } = req.params;
    const userId = req.user._id;

    const vendorRequest = await VendorRequest.findById(requestId);
    if (!vendorRequest) {
      return res.status(404).json({ message: 'Vendor request not found' });
    }

    // Allow vendor owner OR Events Office / Admin roles to access documents
    const role = (req.user?.role || '').toString().toLowerCase();
    const allowedRoles = ['events_office','admin'];
    const hasRoleAccess = allowedRoles.includes(role);
    if (!vendorRequest.vendor.equals(userId) && !hasRoleAccess) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // gather uploader ids to resolve names/emails
    const uploaderIds = new Set();
    if (vendorRequest.taxCardMeta?.uploadedBy) uploaderIds.add(String(vendorRequest.taxCardMeta.uploadedBy));
    if (vendorRequest.logoMeta?.uploadedBy) uploaderIds.add(String(vendorRequest.logoMeta.uploadedBy));
    (vendorRequest.people || []).forEach(p => { if (p.idDocMeta?.uploadedBy) uploaderIds.add(String(p.idDocMeta.uploadedBy)); });

    const users = uploaderIds.size ? await User.find({ _id: { $in: Array.from(uploaderIds) } }).select('firstName lastName name email').lean() : [];
    const userMap = {};
    users.forEach(u => { userMap[String(u._id)] = u; });

    const taxCard = vendorRequest.taxCardMeta ? {
      url: vendorRequest.taxCardMeta.url || vendorRequest.taxCardUrl || null,
      uploadedAt: vendorRequest.taxCardMeta.uploadedAt || null,
      uploadedBy: vendorRequest.taxCardMeta.uploadedBy ? (userMap[String(vendorRequest.taxCardMeta.uploadedBy)] || { id: vendorRequest.taxCardMeta.uploadedBy }) : null
    } : (vendorRequest.taxCardUrl ? { url: vendorRequest.taxCardUrl, uploadedAt: null, uploadedBy: null } : null);

    const logo = vendorRequest.logoMeta ? {
      url: vendorRequest.logoMeta.url || vendorRequest.logoUrl || null,
      uploadedAt: vendorRequest.logoMeta.uploadedAt || null,
      uploadedBy: vendorRequest.logoMeta.uploadedBy ? (userMap[String(vendorRequest.logoMeta.uploadedBy)] || { id: vendorRequest.logoMeta.uploadedBy }) : null
    } : (vendorRequest.logoUrl ? { url: vendorRequest.logoUrl, uploadedAt: null, uploadedBy: null } : null);

    const people = (vendorRequest.people || []).map(p => ({
      name: p.name,
      email: p.email,
      ID: p.ID,
      idDoc: p.idDocMeta ? {
        url: p.idDocMeta.url || p.idDocUrl || null,
        uploadedAt: p.idDocMeta.uploadedAt || null,
        uploadedBy: p.idDocMeta.uploadedBy ? (userMap[String(p.idDocMeta.uploadedBy)] || { id: p.idDocMeta.uploadedBy }) : null
      } : (p.idDocUrl ? { url: p.idDocUrl, uploadedAt: null, uploadedBy: null } : null)
    }));

    res.json({ taxCard, logo, people });
  } catch (e) {
    next(e);
  }
}

export async function downloadVendorDocument(req, res, next) {
  try {
    const { requestId } = req.params;
    const fileKey = req.query.file;
    const userId = req.user._id;

    const vendorRequest = await VendorRequest.findById(requestId).lean();
    if (!vendorRequest) return res.status(404).json({ message: 'Vendor request not found' });

    const role = (req.user?.role || '').toString().toLowerCase();
    const allowedRoles = ['events_office', 'admin'];
    const isOwner = String(vendorRequest.vendor) === String(userId);
    if (!isOwner && !allowedRoles.includes(role)) return res.status(403).json({ message: 'Unauthorized' });

    if (!fileKey) return res.status(400).json({ message: 'file query param required (taxCard|logo|person_<idx>)' });

    // determine url
    let url = null;
    if (fileKey === 'taxCard') url = vendorRequest.taxCardMeta?.url || vendorRequest.taxCardUrl || null;
    else if (fileKey === 'logo') url = vendorRequest.logoMeta?.url || vendorRequest.logoUrl || null;
    else {
      // attendee id pattern: person_0, person0, id_0, id0
      const m = String(fileKey).match(/(\d+)$/);
      if (m) {
        const idx = Number(m[1]);
        const p = (vendorRequest.people || [])[idx];
        if (p) url = p.idDocMeta?.url || p.idDocUrl || null;
      }
    }

    if (!url) return res.status(404).json({ message: 'File not found' });

    // Map URL like /uploads/vendor-docs/filename -> filesystem path
    const UPLOAD_PREFIX = '/uploads/';
    if (!String(url).startsWith(UPLOAD_PREFIX)) return res.status(400).json({ message: 'Invalid file URL' });
    const relPath = url.slice(UPLOAD_PREFIX.length);
    const filePath = path.join(process.cwd(), 'uploads', relPath);

    // Security: ensure filePath is inside uploads dir
    const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(UPLOAD_DIR))) return res.status(400).json({ message: 'Invalid file path' });

    if (!fs.existsSync(resolved)) return res.status(404).json({ message: 'File missing on disk' });

    // Force download
    return res.download(resolved);
  } catch (e) { next(e); }
}
