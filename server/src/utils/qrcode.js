import QRCode from 'qrcode';

/**
 * Generate QR code as a data URL for embedding in HTML emails
 * @param {string} data - The data to encode in the QR code
 * @param {object} options - Optional QR code configuration
 * @returns {Promise<string>} - Data URL of the QR code image
 */
export async function generateQRCodeDataUrl(data, options = {}) {
  try {
    const defaultOptions = {
      type: 'image/png',
      width: 300,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      ...options
    };
    
    const dataUrl = await QRCode.toDataURL(data, defaultOptions);
    return dataUrl;
  } catch (err) {
    console.error('QR code generation error:', err.message);
    throw new Error('Failed to generate QR code');
  }
}

/**
 * Generate QR code as a PNG buffer
 * @param {string} data - The data to encode in the QR code
 * @returns {Promise<Buffer>} - PNG buffer of the QR code
 */
export async function generateQRCodeBuffer(data) {
  try {
    const buffer = await QRCode.toBuffer(data, {
      type: 'image/png',
      width: 300,
      margin: 1
    });
    return buffer;
  } catch (err) {
    console.error('QR code generation error:', err.message);
    throw new Error('Failed to generate QR code');
  }
}

/**
 * Generate a unique QR code string for a visitor registration
 * @param {string} registrationId - MongoDB registration ID
 * @param {string} visitorName - Name of the visitor
 * @param {string} bazaarEventId - Bazaar event ID
 * @returns {string} - Encoded string for QR code
 */
export function encodeVisitorQRData(registrationId, visitorName, bazaarEventId) {
  // Format: registration_id|visitor_name|event_id|timestamp
  return `${registrationId}|${visitorName}|${bazaarEventId}|${Date.now()}`;
}
