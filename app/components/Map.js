'use client';

import { useEffect, useRef, memo, useMemo, useState } from 'react';

function MapComponent({
  reports = [],
  onLocationSelect = null,
  onReportSelect = null,
  selectedLocation = null,
  showUserLocation = true,
}) {
  const mapRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletRef = useRef(null);
  const markersRef = useRef({});
  const markerLayersRef = useRef([]);
  const selectionMarkerRef = useRef(null);
  const onLocationSelectRef = useRef(onLocationSelect);
  const onReportSelectRef = useRef(onReportSelect);
  const [userLocation, setUserLocation] = useState(null);
  const [isGeolocationSuccess, setIsGeolocationSuccess] = useState(false);

  // Keep refs updated with latest callbacks
  useEffect(() => {
    onLocationSelectRef.current = onLocationSelect;
    onReportSelectRef.current = onReportSelect;
  }, [onLocationSelect, onReportSelect]);

  // Memoize reports data to prevent unnecessary recalculations
  const reportMarkers = useMemo(() => {
    if (!Array.isArray(reports)) return [];
    return reports.map((report) => ({
      id: report._id || report.id,
      lat: report.latitude,
      lng: report.longitude,
      data: report,
    }));
  }, [reports]);

  // Detect user location on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !showUserLocation) return;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setIsGeolocationSuccess(true);
        },
        (error) => {
          console.warn('Geolocation error:', error);
          setUserLocation({ lat: 20.5937, lng: 78.9629 }); // Default to center of India
          setIsGeolocationSuccess(false);
        }
      );
    } else {
      setUserLocation({ lat: 20.5937, lng: 78.9629 }); // Default to center of India
      setIsGeolocationSuccess(false);
    }
  }, [showUserLocation]);

  // Detect user location and initialize map on mount
  useEffect(() => {
    if (!userLocation) return;

    let defaultLocation = userLocation || { lat: 20.5937, lng: 78.9629 };

    (async function initializeMap() {
      try {
        if (typeof window === 'undefined') return;

        const L = (await import('leaflet')).default;
        leafletRef.current = L;
        await import('leaflet/dist/leaflet.css');

        const mapElement = document.getElementById('map');
        if (!mapElement) {
          console.warn('Map element not found');
          return;
        }

        // Ensure map container has proper dimensions
        if (mapElement.offsetHeight === 0 || mapElement.offsetWidth === 0) {
          console.warn('Map container has no dimensions');
          return;
        }

        // Clean up existing map
        if (leafletMapRef.current) {
          try {
            leafletMapRef.current.remove();
            leafletMapRef.current = null;
          } catch (error) {
            console.warn('Cleanup error:', error);
          }
        }

        // Clear Leaflet's internal references from the DOM
        if (mapElement._leaflet_id !== undefined) {
          delete mapElement._leaflet_id;
        }

        // Set up Leaflet icons - use simpler icons for better performance
        delete L.Icon.Default.prototype._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl:
            'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
          iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
          shadowUrl:
            'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        });

        // Create new map instance with performance optimizations
        const zoomLevel = isGeolocationSuccess ? 13 : 4;
        const map = L.map('map', {
          maxZoom: 18,
          minZoom: 2,
          maxBounds: [
            [-90, -180],
            [90, 180],
          ], // Restrict to valid coordinates
        }).setView([defaultLocation.lat, defaultLocation.lng], zoomLevel);
        leafletMapRef.current = map;

        // Add tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);

        // Add user location marker (blue circle with crosshair effect)
        if (showUserLocation && defaultLocation) {
          // Main location circle
          L.circleMarker([defaultLocation.lat, defaultLocation.lng], {
            color: '#2563eb',
            radius: 10,
            fillColor: '#60a5fa',
            fillOpacity: 0.8,
            weight: 3,
          })
            .bindPopup(`<div class="font-bold text-blue-600">📍 Your Location</div>`)
            .addTo(map);

          // Accuracy circle (larger, semi-transparent)
          L.circleMarker([defaultLocation.lat, defaultLocation.lng], {
            color: '#2563eb',
            radius: 50,
            fillColor: '#bfdbfe',
            fillOpacity: 0.1,
            weight: 1,
            dashArray: '5, 5',
          }).addTo(map);

          // Center dot
          L.circleMarker([defaultLocation.lat, defaultLocation.lng], {
            color: '#1e40af',
            radius: 3,
            fillColor: '#1e40af',
            fillOpacity: 1,
            weight: 1,
          }).addTo(map);
        }

        // Handle map clicks - place a draggable selection marker
        let selectedMarker = null;
        const createSelectionMarker = (lat, lng) => {
          // Remove previous marker
          if (selectedMarker) {
            try {
              map.removeLayer(selectedMarker);
            } catch (e) {
              /* ignore */
            }
            selectedMarker = null;
          }

          // Normalize coordinates for consistency
          const normalizedLat = parseFloat(lat);
          const normalizedLng = parseFloat(lng);

          selectedMarker = L.marker([normalizedLat, normalizedLng], {
            draggable: true,
            icon: L.icon({
              iconUrl:
                'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23FF0000"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>',
              iconSize: [32, 32],
              iconAnchor: [16, 32],
              popupAnchor: [0, -32],
            }),
          })
            .bindPopup(`📍 Selected: ${normalizedLat.toFixed(6)}, ${normalizedLng.toFixed(6)}`)
            .addTo(map);

          // When dragging ends, notify parent with normalized coordinates
          selectedMarker.on('dragend', function (ev) {
            const { lat: newLat, lng: newLng } = ev.target.getLatLng();
            const normalizedNewLat = parseFloat(newLat);
            const normalizedNewLng = parseFloat(newLng);
            selectedMarker.setPopupContent(`📍 Selected: ${normalizedNewLat.toFixed(6)}, ${normalizedNewLng.toFixed(6)}`);
            if (onLocationSelectRef.current) {
              onLocationSelectRef.current({
                lat: normalizedNewLat,
                lng: normalizedNewLng,
                latitude: normalizedNewLat,
                longitude: normalizedNewLng,
              });
            }
          });

          // Immediately notify parent with normalized coordinates
          if (onLocationSelectRef.current) {
            onLocationSelectRef.current({
              lat: normalizedLat,
              lng: normalizedLng,
              latitude: normalizedLat,
              longitude: normalizedLng,
            });
          }
        };

        map.on('click', (e) => {
          const { lat, lng } = e.latlng;
          createSelectionMarker(lat, lng);
        });

        // If an external selectedLocation is provided (e.g., from sidebar), place marker
        if (selectedLocation) {
          const selLat = selectedLocation.latitude !== undefined ? selectedLocation.latitude : selectedLocation.lat;
          const selLng = selectedLocation.longitude !== undefined ? selectedLocation.longitude : selectedLocation.lng;
          if (selLat !== undefined && selLng !== undefined) {
            try {
              createSelectionMarker(selLat, selLng);
              map.panTo([selLat, selLng]);
            } catch (err) {
              console.warn('Could not place external selection marker', err);
            }
          }
        }

        // Report markers are handled in a dedicated marker-update effect
      } catch (error) {
        console.error('Error loading map:', error);
      }
    })();

    // Cleanup on unmount
    return () => {
      if (leafletMapRef.current) {
        try {
          leafletMapRef.current.remove();
          leafletMapRef.current = null;
        } catch (error) {
          console.warn('Unmount cleanup error:', error);
        }
      }
    };
  }, [
    userLocation,
    isGeolocationSuccess,
    showUserLocation,
  ]);

  // Handle marker updates separately to avoid reinitializing entire map
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!leafletMapRef.current || !leafletRef.current) return;

    try {
      const L = leafletRef.current;
      // Clear existing report markers
      markerLayersRef.current.forEach(marker => {
        leafletMapRef.current.removeLayer(marker);
      });
      markerLayersRef.current = [];

      // Add updated report markers
      reportMarkers.forEach(({ lat, lng, data: report }) => {
        try {
          if (!lat || !lng) return; // Skip if invalid coordinates
          
          const marker = L.marker([lat, lng], {
            icon: L.icon({
              iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
              shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
              iconSize: [25, 41],
              iconAnchor: [12, 41],
              shadowSize: [41, 41],
            }),
          })
            .bindPopup(`<div class="text-sm"><strong>${report.type || 'Report'}</strong><br/>${report.description}</div>`)
            .addTo(leafletMapRef.current);

          marker.on('click', () => onReportSelectRef.current?.(report));
          markerLayersRef.current.push(marker);
        } catch (err) {
          console.warn('Error adding report marker:', err);
        }
      });
    } catch (error) {
      console.warn('Error updating markers:', error);
    }
  }, [reportMarkers, onReportSelect]);

  // Handle selectedLocation marker updates
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!leafletMapRef.current || !leafletRef.current) return;

    try {
      const L = leafletRef.current;
      // Remove existing selection marker
      if (selectionMarkerRef.current) {
        leafletMapRef.current.removeLayer(selectionMarkerRef.current);
        selectionMarkerRef.current = null;
      }

      // Add new selection marker if location selected
      if (selectedLocation && (selectedLocation.lat !== undefined && selectedLocation.lng !== undefined || selectedLocation.latitude !== undefined && selectedLocation.longitude !== undefined)) {
        const lat = selectedLocation.lat || selectedLocation.latitude;
        const lng = selectedLocation.lng || selectedLocation.longitude;
        
        selectionMarkerRef.current = L
          .marker([lat, lng], {
            draggable: true,
            icon: L.icon({
              iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
              shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
              iconSize: [32, 47],
              iconAnchor: [16, 47],
              shadowSize: [41, 41],
            }),
          })
          .addTo(leafletMapRef.current);

        selectionMarkerRef.current.on('dragend', () => {
          const latLng = selectionMarkerRef.current.getLatLng();
          onLocationSelect?.({
            lat: latLng.lat,
            lng: latLng.lng,
          });
        });

        leafletMapRef.current.setView([lat, lng], 14);
      }
    } catch (error) {
      console.warn('Error handling selection marker:', error);
    }
  }, [selectedLocation, onLocationSelect]);

  return (
    <div ref={mapRef} id="map" style={{ width: '100%', height: '100%' }} />
  );
}

MapComponent.displayName = 'Map';

export default memo(MapComponent);
