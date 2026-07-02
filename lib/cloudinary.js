// Cloudinary server config. Used for signed uploads and to store the
// raw CSV/Excel files that admins upload (kept separate from survey rows).
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

// Produce a signature the client widget can use for a direct, signed upload.
export function signUpload(paramsToSign) {
  return cloudinary.utils.api_sign_request(paramsToSign, process.env.CLOUDINARY_API_SECRET);
}

// Upload a raw file buffer (e.g. a parsed CSV kept for audit) to a folder.
export async function uploadRaw(buffer, folder, filename) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'raw', public_id: filename },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}
