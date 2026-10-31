const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Environment variables থেকে কী-গুলো নিচ্ছে
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Multer Storage Setup (ছবি এবং APK ফাইল আপলোডের জন্য)
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    let folderName = 'dsbd_uploads';
    let resourceType = 'auto';

    if (file.fieldname === 'icon' || file.fieldname === 'screenshots') {
      folderName = 'dsbd_icons_screenshots';
      resourceType = 'image';
    } else if (file.fieldname === 'apk') {
      folderName = 'dsbd_apks';
      resourceType = 'raw'; // APK ফাইলের জন্য raw দরকার
    }

    return {
      folder: folderName,
      resource_type: resourceType,
      // ফাইলের নামের স্পেস বা স্পেশাল ক্যারেক্টার এড়াতে Date.now() ব্যবহার করা হলো
      public_id: `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}` 
    };
  }
});

module.exports = { cloudinary, storage };