import { v2 as cloudinary } from 'cloudinary';

// Configure Cloudinary using environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export async function POST(req) {
  try {
    // Check if Cloudinary is configured
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      return Response.json(
        { success: false, message: 'Image upload service not configured. Please contact support.' },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file) {
      return Response.json({ success: false, message: 'No file provided' }, { status: 400 });
    }

    // Validate file is an image
    if (!file.type || !file.type.startsWith('image/')) {
      return Response.json(
        { success: false, message: 'Only image files are allowed' },
        { status: 400 }
      );
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return Response.json(
        { success: false, message: 'File size must be less than 5MB' },
        { status: 400 }
      );
    }

    // Read file into buffer and convert to data URI
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64 = buffer.toString('base64');
    const dataUri = `data:${file.type};base64,${base64}`;

    // Upload to Cloudinary
    const uploadOptions = {
      folder: process.env.CLOUDINARY_UPLOAD_FOLDER || 'roadwatch',
      resource_type: 'image',
      use_filename: true,
      unique_filename: true,
      overwrite: false,
    };

    let result;
    try {
      result = await cloudinary.uploader.upload(dataUri, uploadOptions);
    } catch (err) {
      console.error('Cloudinary upload error:', err);
      // Provide more specific error messages
      if (err.message?.includes('Invalid API Key')) {
        return Response.json(
          { success: false, message: 'Image upload service authentication failed' },
          { status: 503 }
        );
      }
      return Response.json(
        { success: false, message: 'Image upload failed. Please try again.' },
        { status: 500 }
      );
    }

    const imageUrl = result.secure_url || result.url;
    const filename = result.public_id;

    return Response.json(
      {
        success: true,
        message: 'Image uploaded successfully',
        imageUrl,
        filename,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Upload error:', error);
    return Response.json(
      { success: false, message: error.message || 'Upload failed' },
      { status: 500 }
    );
  }
}
