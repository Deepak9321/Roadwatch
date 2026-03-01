/**
 * Reverse geocoding utility - Convert coordinates to address
 * Uses OpenStreetMap Nominatim API (free, no API key required)
 */

export async function getAddressFromCoordinates(latitude, longitude) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
      {
        headers: {
          Accept: 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error('Geocoding failed');
    }

    const data = await response.json();

    // Extract address components
    const address = data.address;

    // Build a readable address string
    const parts = [];

    if (address.road) parts.push(address.road);
    if (address.house_number) parts[0] = `${address.house_number} ${parts[0] || ''}`.trim();
    if (address.neighbourhood) parts.push(address.neighbourhood);
    if (address.city || address.town) parts.push(address.city || address.town);
    if (address.county) parts.push(address.county);
    if (address.state) parts.push(address.state);
    if (address.postcode) parts.push(address.postcode);
    if (address.country) parts.push(address.country);

    const fullAddress = parts.filter(Boolean).join(', ');

    return {
      address: fullAddress,
      street: address.road || address.path || 'Unknown Street',
      city: address.city || address.town || 'Unknown City',
      country: address.country || 'Unknown Country',
      raw: address,
    };
  } catch (error) {
    console.error('Geocoding error:', error);
    return {
      address: 'Address not available',
      street: 'Unknown',
      city: 'Unknown',
      country: 'Unknown',
      raw: null,
    };
  }
}
