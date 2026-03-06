import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default icon path (broken in Vite builds)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const STATUS_COLOR: Record<string, string> = {
  resolved: '#10b981',
  rejected: '#6b7280',
  escalated: '#ef4444',
  in_progress: '#f59e0b',
  submitted: '#3b82f6',
  pending: '#8b5cf6',
};

const DEPT_ICONS: Record<string, string> = {
  water: '💧', road: '🛣️', electricity: '⚡', sanitation: '🧹', healthcare: '🏥',
};

function createColoredMarker(color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width: 28px; height: 28px; border-radius: 50%;
      background: ${color}; border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
    "></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

import { useTranslation } from 'react-i18next';

export default function MapPage() {
  const { t } = useTranslation();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const markersLayer = useRef<L.LayerGroup | null>(null);
  const [stats, setStats] = useState({ total: 0, withCoords: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    // Initialize map centered on India
    const map = L.map(mapRef.current, { zoomControl: true }).setView([20.5937, 78.9629], 5);
    mapInstance.current = map;
    markersLayer.current = L.layerGroup().addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    // Fetch petition locations
    console.log('[MapPage] Fetching map data from /api/petitions/map');
    apiFetch('/api/petitions/map')
      .then((petitions: any[]) => {
        console.log('[MapPage] Received', petitions.length, 'petitions for map');

        const withCoords = petitions.filter(p => p.location_lat != null && p.location_lng != null);
        console.log('[MapPage]', withCoords.length, 'have valid coordinates');
        setStats({ total: petitions.length, withCoords: withCoords.length });

        withCoords.forEach(pet => {
          // Ensure numbers (DB returns them as strings sometimes)
          const lat = parseFloat(pet.location_lat);
          const lng = parseFloat(pet.location_lng);

          if (isNaN(lat) || isNaN(lng)) {
            console.warn('[MapPage] Invalid coords for petition', pet.id, lat, lng);
            return;
          }

          const color = STATUS_COLOR[pet.status] || '#3b82f6';
          const icon = DEPT_ICONS[pet.category] || '📋';
          const marker = L.marker([lat, lng], { icon: createColoredMarker(color) });

          marker.bindPopup(`
            <div style="font-family:system-ui,sans-serif;min-width:200px;max-width:260px;">
              <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${icon} ${pet.title}</div>
              <div style="font-size:11px;color:#666;margin-bottom:4px;">${t('dept_' + pet.category)}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <span style="background:#e5e7eb;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;">${t('status_' + pet.status) || pet.status}</span>
                <span style="background:#dbeafe;padding:1px 6px;border-radius:999px;font-size:10px;">${pet.priority || 'medium'}</span>
              </div>
              <div style="font-size:10px;color:#888;">📍 ${pet.location_address || t('location_set_popup')}</div>
              <div style="font-size:10px;color:#aaa;margin-top:2px;">ID: ${pet.id.slice(0, 8)}...</div>
            </div>
          `);

          marker.addTo(markersLayer.current!);
        });

        // Auto-fit map to markers if any exist
        if (withCoords.length > 0) {
          const bounds = L.latLngBounds(withCoords.map(p => [parseFloat(p.location_lat), parseFloat(p.location_lng)]));
          map.fitBounds(bounds, { padding: [40, 40] });
        }
      })
      .catch(err => {
        console.error('[MapPage] Error fetching map data:', err);
        setError(err.message || 'Failed to load map data');
      })
      .finally(() => setLoading(false));

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div>
        <h1 className="text-2xl font-heading font-bold">{t('petition_map_title')}</h1>
        <p className="text-sm text-muted-foreground">
          {loading ? t('loading_map_data') : error ? (
            <span className="text-destructive">{error}</span>
          ) : (
            <>
              {t('map_showing_petitions', { withCoords: stats.withCoords, total: stats.total })}
              {' '}
              <span className="inline-flex items-center gap-3 ml-1 text-xs">
                {Object.entries(STATUS_COLOR).slice(0, 4).map(([s, c]) => (
                  <span key={s} className="inline-flex items-center gap-1">
                    <span style={{ background: c }} className="w-2.5 h-2.5 rounded-full inline-block" />
                    <span className="capitalize">{t('status_' + s)}</span>
                  </span>
                ))}
              </span>
            </>
          )}
        </p>
      </div>
      <div ref={mapRef} className="h-[520px] w-full rounded-xl border overflow-hidden shadow-md" />
    </div>
  );
}
