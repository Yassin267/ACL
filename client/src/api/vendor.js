import { get, post, patch, http } from './http.js';

export const bazaars = (openOnly=true,page=1)=> get('/vendor/bazaars',{openOnly,page});
export const myEvents = ()=> get('/vendor/me/events');

export const createBazaarReq = (b)=> post('/vendor-requests/bazaar', b);
export const createPlatformReq = (b)=> post('/vendor-requests/platform', b);
export const respondSuggestion = (id, action)=> patch(`/vendor-requests/${id}/respond-suggestion`, { action });
export const cancelRequest = (id)=> patch(`/vendor-requests/${id}/cancel`, {});
export const occupancy = (from,to)=> get('/vendor-requests/platform/occupancy', { from, to });
export const allQueueShared = ()=> get('/vendor-requests/all');
export const createPaymentIntent = (requestId, amount)=> post('/payments/vendor-intent', { vendorRequestId: requestId, amount });
export const sendQRCodes = (requestId)=> post(`/vendor-requests/${requestId}/send-qr-codes`, {});
export const confirmPayment = (requestId, paymentIntentId) => post('/payments/vendor-confirm', { vendorRequestId: requestId, paymentIntentId });

export const uploadDocuments = async (requestId, formData, onProgress) => {
  try {
    const res = await http.post(`/vendor/${requestId}/upload-documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      }
    });
    return res.data || res;
  } catch (err) {
    // normalize error shape similar to previous behavior
    const msg = err?.response?.data?.message || err?.message || 'Upload failed';
    throw { response: { data: { message: msg } } };
  }
};

export const getDocuments = (requestId) => get(`/vendor/${requestId}/documents`);

export const getLoyalty = () => get('/vendor/loyalty');
export const applyLoyalty = (body) => post('/vendor/loyalty/apply', body);
export const cancelLoyalty = () => post('/vendor/loyalty/cancel', {});
export const listLoyaltyVendors = () => get('/loyalty/vendors');
