// config/cloudinary.js
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ── Storage presets ───────────────────────────────────────────────
const makeStorage = (folder, transforms = []) =>
  new CloudinaryStorage({
    cloudinary,
    params: {
      folder: `fixerhub/${folder}`,
      allowed_formats: ['jpg','jpeg','png','webp'],
      transformation: transforms,
    },
  });

// Avatar — square 400x400
const avatarStorage   = makeStorage('avatars',    [{ width:400, height:400, crop:'fill', gravity:'face', quality:'auto:good', fetch_format:'auto' }]);
// Gig thumbnail — 1280x720
const thumbStorage    = makeStorage('thumbnails', [{ width:1280, height:720, crop:'fill', quality:'auto:good', fetch_format:'auto' }]);
// Portfolio — optimized, max 1600px
const portfolioStorage= makeStorage('portfolio',  [{ width:1600, crop:'limit', quality:'auto:good', fetch_format:'auto' }]);
// ID docs — private, no transform
const idStorage       = makeStorage('id_docs',    [{ quality:'auto:best' }]);

const upload = {
  avatar:    multer({ storage: avatarStorage,    limits:{ fileSize:5*1024*1024 } }),
  thumbnail: multer({ storage: thumbStorage,     limits:{ fileSize:10*1024*1024 } }),
  portfolio: multer({ storage: portfolioStorage, limits:{ fileSize:10*1024*1024 } }),
  idDoc:     multer({ storage: idStorage,        limits:{ fileSize:10*1024*1024 } }),
  any:       multer({ storage: makeStorage('misc'), limits:{ fileSize:10*1024*1024 } }),
};

// ── Helpers ───────────────────────────────────────────────────────
const deleteImage = async (publicId) => {
  try { await cloudinary.uploader.destroy(publicId); }
  catch (e) { console.warn('Cloudinary delete failed:', e.message); }
};

const getOptimizedUrl = (url, w, h) =>
  url?.replace('/upload/', `/upload/w_${w},h_${h},c_fill,q_auto,f_auto/`) || url;

module.exports = { cloudinary, upload, deleteImage, getOptimizedUrl };
