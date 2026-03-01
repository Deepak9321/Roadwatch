'use client';

import { useState, useEffect, memo, useCallback } from 'react';
import Image from 'next/image';

const ReportForm = memo(function ReportForm({ onReportAdded, initialLocation = null }) {
  const [formData, setFormData] = useState({
    description: '',
    severity: 'medium',
    latitude: initialLocation?.latitude || '',
    longitude: initialLocation?.longitude || '',
  });
  const [images, setImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]); // Array of {id, preview, file}
  const [imageUploadProgress, setImageUploadProgress] = useState({});
  const [imageUploadErrors, setImageUploadErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [getLocationLoading, setGetLocationLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Update form when initialLocation changes (from map selection)
  useEffect(() => {
    if (initialLocation) {
      // Support both lat/lng and latitude/longitude property names
      const lat = initialLocation.latitude !== undefined ? initialLocation.latitude : initialLocation.lat;
      const lng = initialLocation.longitude !== undefined ? initialLocation.longitude : initialLocation.lng;
      
      setFormData((prev) => ({
        ...prev,
        latitude: lat !== undefined ? lat.toString() : '',
        longitude: lng !== undefined ? lng.toString() : '',
      }));
    }
  }, [initialLocation]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setError(''); // Clear error on change
  }, []);

  const handleImageSelect = useCallback((e) => {
    const selectedFiles = Array.from(e.target.files || []);

    if (selectedFiles.length === 0) return;

    setImages((prev) => {
      if (prev.length + selectedFiles.length > 5) {
        setError('Maximum 5 images allowed per report');
        return prev;
      }

      const validFiles = selectedFiles.filter((file) => {
        const isImageByMimeType = file.type && file.type.startsWith && file.type.startsWith('image');
        const validExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
        const isImageByExtension = validExtensions.some((ext) =>
          file.name.toLowerCase().endsWith(ext)
        );

        if (!isImageByMimeType && !isImageByExtension) {
          setError('Only image files are allowed (JPG, PNG, GIF, WebP, BMP)');
          return false;
        }
        if (file.size > 5 * 1024 * 1024) {
          setError('Each image must be less than 5MB');
          return false;
        }
        return true;
      });

      // Build previews directly without async callbacks to prevent duplicates
      validFiles.forEach((file, idx) => {
        const reader = new FileReader();
        const uniqueId = `img-${Date.now()}-${idx}-${Math.random()}`;
        
        reader.onload = (event) => {
          setImagePreviews((prev) => {
            // Only add if not already present (safety check)
            const exists = prev.some(p => p.id === uniqueId);
            if (exists) {
              return prev;
            }
            return [...prev, { id: uniqueId, preview: event.target.result, file }];
          });
        };
        
        reader.onerror = () => {};
        
        reader.readAsDataURL(file);
      });

      setError('');
      return [...prev, ...validFiles];
    });
  }, []);

  // Drag and drop handlers
  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      const droppedFiles = Array.from(e.dataTransfer.files || []);
      const imageFiles = droppedFiles.filter((file) => file.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        const event = { target: { files: imageFiles } };
        handleImageSelect(event);
      }
    },
    [handleImageSelect]
  );

  const removeImage = useCallback((imageId) => {
    setImages((prev) => prev.filter((_, i) => {
      const previewToRemove = imagePreviews[i];
      return !previewToRemove || previewToRemove.id !== imageId;
    }));
    setImagePreviews((prev) => prev.filter((item) => item.id !== imageId));
  }, [imagePreviews]);

  const getCurrentLocation = useCallback(() => {
    if (navigator.geolocation) {
      setGetLocationLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData((prev) => ({
            ...prev,
            latitude: position.coords.latitude.toString(),
            longitude: position.coords.longitude.toString(),
          }));
          setSuccess('Location detected successfully!');
          setTimeout(() => setSuccess(''), 3000);
          setGetLocationLoading(false);
        },
        () => {
            setError('Unable to get your location. Please enter manually or click on the map.');
            setGetLocationLoading(false);
          }
      );
    } else {
      setError('Geolocation is not supported by your browser. Please enter location manually.');
    }
  }, []);

  const retryImageUpload = useCallback((imageId) => {
    const previewIndex = imagePreviews.findIndex(p => p.id === imageId);
    if (previewIndex === -1 || !images[previewIndex]) return;

    const retryUploadSingleImage = async () => {
      const formDataUpload = new FormData();
      formDataUpload.append('file', images[previewIndex]);

      try {
        setImageUploadProgress((prev) => ({
          ...prev,
          [imageId]: 'uploading',
        }));
        setImageUploadErrors((prev) => ({
          ...prev,
          [imageId]: '',
        }));

        const response = await fetch('/api/upload', {
          method: 'POST',
          body: formDataUpload,
        });

        let data = null;
        try {
          const text = await response.text();
          data = text ? JSON.parse(text) : null;
        } catch (err) {
          data = null;
        }

        if (!response.ok) {
          const errorMsg = (data && data.message) || `Failed to upload image`;
          setImageUploadProgress((prev) => ({
            ...prev,
            [imageId]: 'error',
          }));
          setImageUploadErrors((prev) => ({
            ...prev,
            [imageId]: errorMsg,
          }));
        } else if (data && data.success && data.imageUrl) {
          setImageUploadProgress((prev) => ({
            ...prev,
            [imageId]: 'success',
          }));
          setImageUploadErrors((prev) => ({
            ...prev,
            [imageId]: '',
          }));
        } else {
          const errorMsg = (data && data.message) || 'Invalid response';
          setImageUploadProgress((prev) => ({
            ...prev,
            [imageId]: 'error',
          }));
          setImageUploadErrors((prev) => ({
            ...prev,
            [imageId]: errorMsg,
          }));
        }
      } catch (err) {
        console.error(`Error retrying image:`, err);
        setImageUploadProgress((prev) => ({
          ...prev,
          [imageId]: 'error',
        }));
        setImageUploadErrors((prev) => ({
          ...prev,
          [imageId]: err.message || 'Upload failed',
        }));
      }
    };

    retryUploadSingleImage();
  }, [images, imagePreviews]);

  const validateCoordinates = useCallback((lat, lng) => {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    if (isNaN(latitude) || isNaN(longitude)) {
      return false;
    }

    if (latitude < -90 || latitude > 90) {
      return false;
    }

    if (longitude < -180 || longitude > 180) {
      return false;
    }

    return true;
  }, []);

  const uploadImages = useCallback(
    async (imagesToUpload) => {
      if (!imagesToUpload || imagesToUpload.length === 0) {
        return [];
      }

      try {
        setUploading(true);
        const uploadedImages = [];

        for (let i = 0; i < imagesToUpload.length; i++) {
          const previewItem = imagePreviews[i];
          const imageId = previewItem?.id;
          
          const formDataUpload = new FormData();
          formDataUpload.append('file', imagesToUpload[i]);

          try {
            // Update progress for this image
            setImageUploadProgress((prev) => ({
              ...prev,
              [imageId]: 'uploading',
            }));
            setImageUploadErrors((prev) => ({
              ...prev,
              [imageId]: '',
            }));

            const response = await fetch('/api/upload', {
              method: 'POST',
              body: formDataUpload,
            });

            let data = null;
            try {
              const text = await response.text();
              data = text ? JSON.parse(text) : null;
            } catch (err) {
              console.warn('Non-JSON or empty response from /api/upload', err);
              data = null;
            }

            if (!response.ok) {
              const errorMsg = (data && data.message) || `Failed to upload image ${i + 1}`;
              setImageUploadProgress((prev) => ({
                ...prev,
                [imageId]: 'error',
              }));
              setImageUploadErrors((prev) => ({
                ...prev,
                [imageId]: errorMsg,
              }));
              // Don't throw - allow other images to upload
            } else if (data && data.success && data.imageUrl) {
              uploadedImages.push({
                url: data.imageUrl,
                caption: `Image ${i + 1}`,
                uploadedAt: new Date(),
              });
              setImageUploadProgress((prev) => ({
                ...prev,
                [imageId]: 'success',
              }));
            } else {
              const errorMsg = (data && data.message) || `Invalid response for image ${i + 1}`;
              setImageUploadProgress((prev) => ({
                ...prev,
                [imageId]: 'error',
              }));
              setImageUploadErrors((prev) => ({
                ...prev,
                [imageId]: errorMsg,
              }));
              // Don't throw - allow other images to upload
            }
          } catch (err) {
            console.error(`Error uploading image ${i + 1}:`, err);
            setImageUploadProgress((prev) => ({
              ...prev,
              [imageId]: 'error',
            }));
            setImageUploadErrors((prev) => ({
              ...prev,
              [imageId]: err.message || `Upload failed`,
            }));
            // Continue to next image instead of throwing
          }
        }

        return uploadedImages;
      } catch (err) {
        const errorMsg = err.message || 'Error uploading images. Please try again.';
        setError(errorMsg);
        console.error('Upload error:', err);
        return [];
      } finally {
        setUploading(false);
      }
    },
    [imagePreviews]
  );

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      
      // Prevent concurrent submissions
      if (isSubmitting || loading) {
        return;
      }

      setError('');
      setSuccess('');

      // Validation
      if (!formData.description.trim()) {
        setError('Please provide a description of the pothole');
        return;
      }

      if (formData.description.trim().length < 10) {
        setError('Description must be at least 10 characters');
        return;
      }

      if (!formData.latitude || !formData.longitude) {
        setError('Please select a location or use your current location');
        return;
      }

      if (!validateCoordinates(formData.latitude, formData.longitude)) {
        setError('Invalid coordinates. Latitude: -90 to 90, Longitude: -180 to 180');
        return;
      }

      try {
        setIsSubmitting(true);
        setLoading(true);

        // Upload images first if any selected
        let uploadedImages = [];
        let partialUploadWarning = '';
        if (images.length > 0) {
          uploadedImages = await uploadImages(images);
          // Check if some images failed to upload
          if (uploadedImages.length === 0 && images.length > 0) {
            // All images failed
            setError('All images failed to upload. Please fix errors and retry, or submit without images.');
            setIsSubmitting(false);
            setLoading(false);
            return;
          } else if (uploadedImages.length < images.length) {
            // Some images failed
            partialUploadWarning = `⚠️ Only ${uploadedImages.length} of ${images.length} images uploaded. Check errors above.`;
          }
        }

        // Submit report with image URLs (or empty if no images uploaded)
        const response = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: formData.description.trim(),
            severity: formData.severity,
            latitude: parseFloat(formData.latitude),
            longitude: parseFloat(formData.longitude),
            images: uploadedImages,
          }),
        });

        if (response.ok) {
          let _result = null;
          try {
            const text = await response.text();
            _result = text ? JSON.parse(text) : null;
          } catch (err) {
            console.warn('Non-JSON or empty response from /api/reports', err);
            _result = null;
          }
          console.log('✅ Report submitted successfully:', _result);
          const successMsg = partialUploadWarning 
            ? `✅ Report submitted! ${partialUploadWarning}`
            : '✅ Pothole reported successfully! Thank you for your contribution.';
          setSuccess(successMsg);
          setFormData({
            description: '',
            severity: 'medium',
            latitude: '',
            longitude: '',
          });
          setImages([]);
          setImagePreviews([]);
          setImageUploadProgress({});
          setImageUploadErrors({});
          // Reset error state
          setError('');
          // Notify parent after success message displays
          console.log('Calling onReportAdded callback...');
          setTimeout(() => {
            console.log('onReportAdded callback triggered');
            onReportAdded();
          }, 500);
        } else {
          let errorData = null;
          try {
            const text = await response.text();
            errorData = text ? JSON.parse(text) : null;
          } catch (err) {
            console.warn('Non-JSON or empty error response from /api/reports', err);
            errorData = null;
          }
          setError(
            (errorData && errorData.message) || 'Failed to submit report. Please try again.'
          );
        }
      } catch (err) {
        console.error('Submit error:', err);
        if (err instanceof TypeError) {
          // Network/connection error
          setError('Network error: Please check your internet connection and try again.');
        } else if (err.message.includes('fetch')) {
          setError('Connection failed. Please check your network and try again.');
        } else {
          setError(err.message || 'Error submitting report. Please try again.');
        }
      } finally {
        setLoading(false);
        setIsSubmitting(false);
      }
    },
    [formData, images, onReportAdded, uploadImages, validateCoordinates, isSubmitting, loading]
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">Report a Pothole</h2>
        <p className="text-xs text-gray-600 mb-4">Help us fix roads in your area</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description <span className="text-red-500">*</span>
        </label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="Describe the pothole condition (depth, size, surface damage, etc.)"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          rows="4"
          maxLength="500"
          required
        />
        <p className="text-xs text-gray-500 mt-1">{formData.description.length}/500</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Severity Level <span className="text-red-500">*</span>
        </label>
        <div className="flex gap-2">
          {['low', 'medium', 'high'].map((level) => (
            <label key={level} className="flex items-center">
              <input
                type="radio"
                name="severity"
                value={level}
                checked={formData.severity === level}
                onChange={handleChange}
                className="mr-2"
              />
              <span className="text-sm">
                {level === 'low' && '🟡 Low'}
                {level === 'medium' && '🟠 Medium'}
                {level === 'high' && '🔴 High'}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          📸 Upload Images <span className="text-gray-500 text-xs">(Optional - Max 5 images, 5MB each)</span>
        </label>

        {/* Image Validation Info */}
        <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
          ✓ Supported: JPG, PNG, GIF, WebP, BMP
          <br />✓ Max 5MB per image • {images.length}/5 images
        </div>

        <div
          className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleImageSelect}
            disabled={images.length >= 5 || uploading}
            className="hidden"
            id="image-upload"
          />
          <label htmlFor="image-upload" className="cursor-pointer block">
            <div className="text-3xl mb-2">📷</div>
            <p className="text-sm text-gray-600">
              {images.length >= 5
                ? '✅ Maximum images reached'
                : 'Click to upload or drag images here'}
            </p>
            <p className="text-xs text-gray-500 mt-1">{images.length}/5 images selected</p>
          </label>
        </div>

        {imagePreviews.length > 0 && (
          <div className="mt-3">
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3 mb-3">
              {imagePreviews.map((previewItem, index) => {
                const uploadStatus = imageUploadProgress[previewItem.id];
                const uploadError = imageUploadErrors[previewItem.id];
                return (
                  <div key={previewItem.id} className="relative group">
                    <div className="w-full h-24 relative rounded overflow-hidden border border-gray-300">
                      <Image
                        src={previewItem.preview}
                        alt={`Preview ${index + 1}`}
                        fill
                        sizes="(max-width: 768px) 50vw, 33vw"
                        className="object-cover"
                        unoptimized
                      />
                      {/* Upload Status Overlay */}
                      {uploadStatus && (
                        <div className={`absolute inset-0 flex items-center justify-center ${
                          uploadStatus === 'uploading' ? 'bg-blue-500 bg-opacity-50' :
                          uploadStatus === 'success' ? 'bg-green-500 bg-opacity-50' :
                          'bg-red-500 bg-opacity-50'
                        }`}>
                          {uploadStatus === 'uploading' && <span className="text-white text-xs font-bold">📤</span>}
                          {uploadStatus === 'success' && <span className="text-white text-lg">✅</span>}
                          {uploadStatus === 'error' && <span className="text-white text-lg">❌</span>}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(previewItem.id)}
                      disabled={uploading}
                      className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                    >
                      ✕
                    </button>
                    <p className="text-xs text-gray-500 mt-1 text-center">
                      {previewItem.file?.name || `Image ${index + 1}`}
                    </p>
                    <p className="text-xs text-gray-400 text-center">
                      {previewItem.file?.size ? `${(previewItem.file.size / 1024 / 1024).toFixed(2)} MB` : ''}
                    </p>
                  </div>
                );
              })}
            </div>
            {/* Per-image error messages with retry buttons */}
            {Object.entries(imageUploadErrors).map(([imageId, error]) =>
              error ? (
                <div key={imageId} className="mb-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex justify-between items-center">
                  <span>❌ {imagePreviews.find(p => p.id === imageId)?.file?.name || 'Image'}: {error}</span>
                  <button
                    type="button"
                    onClick={() => retryImageUpload(imageId)}
                    disabled={uploading || imageUploadProgress[imageId] === 'uploading'}
                    className="ml-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white px-2 py-1 rounded text-xs font-semibold whitespace-nowrap"
                  >
                    🔄 Retry
                  </button>
                </div>
              ) : null
            )}
          </div>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Location <span className="text-red-500">*</span>
        </label>
        {!formData.latitude || !formData.longitude ? (
          <div className="mb-2 p-2 bg-orange-50 border border-orange-200 rounded text-xs text-orange-700">
            ⚠️ Select location by clicking on the map or using your current location
          </div>
        ) : (
          <div className="mb-2 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-700">
            ✓ Location selected at {parseFloat(formData.latitude).toFixed(4)}, {parseFloat(formData.longitude).toFixed(4)}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div>
            <label className="text-xs text-gray-600">Latitude</label>
            <input
              type="number"
              name="latitude"
              value={formData.latitude}
              onChange={handleChange}
              placeholder="-90 to 90"
              step="0.00001"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Longitude</label>
            <input
              type="number"
              name="longitude"
              value={formData.longitude}
              onChange={handleChange}
              placeholder="-180 to 180"
              step="0.00001"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              required
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={getCurrentLocation}
        disabled={getLocationLoading}
        className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 disabled:opacity-50 text-white py-2 rounded-lg transition text-sm font-semibold"
      >
        {getLocationLoading ? '📍 Detecting location...' : '📍 Use My Current Location'}
      </button>

      <p className="text-xs text-gray-500 text-center">or click on the map to select location</p>

      {error && (
        <div className="p-3 bg-red-50 border border-red-300 text-red-700 rounded text-sm animate-pulse">
          ❌ {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 border border-green-300 text-green-700 rounded text-sm">
          ✅ {success}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || uploading}
        className="w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 disabled:opacity-50 text-white py-2 rounded-lg font-semibold transition"
      >
        {uploading ? '📸 Uploading images...' : loading ? '🔄 Submitting...' : '✓ Submit Report'}
      </button>
    </form>
  );
});

ReportForm.displayName = 'ReportForm';

export default ReportForm;
