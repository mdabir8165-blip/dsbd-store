const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// শুধুমাত্র ছবি (Icon এবং Screenshot) Cloudinary-তে যাবে
const imageStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    return {
      folder: 'dsbd_images', // ছবির জন্য আলাদা ফোল্ডার
      resource_type: 'image',
      public_id: `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}` 
    };
  }
});

module.exports = { cloudinary, imageStorage };