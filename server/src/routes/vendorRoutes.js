import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import requireRole, { Roles } from "../middleware/requireRole.js";
import { myEvents, listBazaarsForVendor } from "../controllers/vendorController.js";
import { uploadVendorDocuments, getVendorDocuments } from "../controllers/vendorUploadController.js";
import { getMyLoyalty, applyLoyalty, cancelLoyalty } from '../controllers/vendorLoyaltyController.js';
import multer from "multer";

const r = Router();
r.use(requireAuth, requireRole(Roles.VENDOR));

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    // Allow only images and PDFs for tax card and logo
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only images and PDFs allowed.'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

r.get("/bazaars", listBazaarsForVendor);
r.get("/me/events", myEvents);
r.get('/loyalty', getMyLoyalty);
r.post('/loyalty/apply', applyLoyalty);
r.post('/loyalty/cancel', cancelLoyalty);
r.post("/:requestId/upload-documents", upload.any(), uploadVendorDocuments);
r.get("/:requestId/documents", getVendorDocuments);

export default r;
