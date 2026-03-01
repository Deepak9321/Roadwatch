'use client';

import { useEffect, useState } from 'react';

export default function Map({ reports, onLocationSelect = null, onReportSelect = null }) {
  const [_mapLoaded, setMapLoaded] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [_selectedLocation, setSelectedLocation] = useState(null);
  const [mapInstance, setMapInstance] = useState(null);
  const [isGeolocationSuccess, setIsGeolocationSuccess] = useState(false);
  const [severityFilter, _setSeverityFilter] = useState('all');
  const [statusFilter, _setStatusFilter] = useState('all');

  // Detect user location on mount
  useEffect(() => {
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
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !userLocation) return;

    let map = null;

    const initializeMap = async () => {
      try {
        const L = (await import('leaflet')).default;
        await import('leaflet/dist/leaflet.css');

        delete L.Icon.Default.prototype._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl:
            'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
          iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
          shadowUrl:
            'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        });

        const mapElement = document.getElementById('map');
        if (!mapElement) return;

        // Check if map already exists and remove it
        if (mapInstance) {
          mapInstance.remove();
          setMapInstance(null);
        }

        // Use zoom 13 for user's current location, zoom 4 for India overview
        const zoomLevel = isGeolocationSuccess ? 13 : 4;
        map = L.map('map').setView([userLocation.lat, userLocation.lng], zoomLevel);
        setMapInstance(map);

        // Add user location marker with better styling
        L.circleMarker([userLocation.lat, userLocation.lng], {
          color: 'blue',
          radius: 8,
          fillColor: 'cyan',
          fillOpacity: 0.7,
          weight: 2,
        })
          .bindPopup('📍 Your Current Location')
          .addTo(map);

        // Add OSM tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);

        // Handle map clicks for location selection
        map.on('click', (e) => {
          const { lat, lng } = e.latlng;
          setSelectedLocation({ lat, lng });

          // Call parent callback if provided
          if (onLocationSelect) {
            onLocationSelect({ latitude: lat, longitude: lng });
          }

          // Remove previous selected marker if exists
          const selectedMarker = document.getElementById('selected-marker');
          if (selectedMarker) {
            selectedMarker.remove();
          }

          // Add red marker for selected location
          const marker = L.marker([lat, lng], {
            icon: L.icon({
              iconUrl:
                'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23FF0000"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>',
              iconSize: [32, 32],
              iconAnchor: [16, 32],
              popupAnchor: [0, -32],
            }),
          })
            .bindPopup(`📍 Selected: ${lat.toFixed(6)}, ${lng.toFixed(6)}`)
            .addTo(map);

          marker._icon.id = 'selected-marker';
        });

        // Filter and add report markers
        const filteredReports = reports.filter((report) => {
          const matchesSeverity = severityFilter === 'all' || report.severity === severityFilter;
          const matchesStatus =
            statusFilter === 'all' || (report.status || 'open') === statusFilter;
          return matchesSeverity && matchesStatus && report.latitude && report.longitude;
        });

        filteredReports.forEach((report) => {
          const severity = report.severity || 'medium';
          const colors = {
            low: '#FFA500',
            medium: '#FF6347',
            high: '#DC143C',
          };

          const icon = L.icon({
            iconUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${encodeURIComponent(colors[severity])}"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>`,
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            popupAnchor: [0, -32],
          });

          const _marker = L.marker([report.latitude, report.longitude], { icon })
            .bindPopup(
              `<div class="p-2 max-w-xs">
                <h3 class="font-bold">${report.severity.toUpperCase()}</h3>
                <p class="text-sm">${report.description}</p>
                <p class="text-xs text-gray-600 mt-1">Status: ${(report.status || 'open').replace('-', ' ').toUpperCase()}</p>
                <p class="text-xs text-gray-600">${new Date(report.createdAt).toLocaleDateString()}</p>
              </div>`
            )
            .on('click', () => {
              if (onReportSelect) {
                onReportSelect(report);
              }
            })
            .addTo(map);
        });

        setMapLoaded(true);
      } catch (error) {
        console.error('Error loading map:', error);
      }
    };

    initializeMap();

    // Cleanup function
    return () => {
      if (map) {
        map.remove();
      }
    };
  }, [reports, userLocation, isGeolocationSuccess, severityFilter, statusFilter, mapInstance, onLocationSelect, onReportSelect]);

  return <div id="map" className="w-full h-full" />;
}
