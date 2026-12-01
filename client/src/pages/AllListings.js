import React, { useEffect, useMemo, useState } from 'react';
import { fetchRooms, fetchNearbyRooms, fetchAdvancedSearchRooms } from '../api';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './AllListings.css';

import { useToast } from '../context/ToastContext';
import { FaFilter, FaLocationArrow, FaSearch } from 'react-icons/fa';
import Skeleton from '../components/ui/Skeleton';
import MapView from '../components/ui/MapView';

const DEFAULT_MAX_PRICE = 100000;
const ROOM_TYPES = ['Single Room', 'Shared Room', 'Studio', 'Apartment'];
const AMENITY_FILTERS = [
  { label: 'Student friendly', value: 'Student Friendly', keywords: ['student'] },
  { label: 'Pet friendly', value: 'Pet Friendly', keywords: ['pet'] },
  { label: 'Attached bath', value: 'Attached Bath', keywords: ['attached bath', 'private bath', 'bathroom'] },
  { label: 'Parking', value: 'Parking', keywords: ['parking'] }
];

// Haversine formula to calculate distance in km
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of Earth in km
  const toRad = (val) => val * Math.PI / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const radLat1 = toRad(lat1);
  const radLat2 = toRad(lat2);

  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(radLat1) * Math.cos(radLat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

export default function AllListings() {
  const [rooms, setRooms] = useState([]);
  const [defaultRooms, setDefaultRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [sortedByDistance, setSortedByDistance] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState(DEFAULT_MAX_PRICE);
  const [minimumGuests, setMinimumGuests] = useState(1);
  const [roomType, setRoomType] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [sortOrder, setSortOrder] = useState('recommended');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError('');

    // Parse search params
    const searchParams = new URLSearchParams(location.search);
    const searchQuery = (searchParams.get('search') || '').trim();
    const parsedMaxPrice = Number(searchParams.get('maxPrice'));
    const parsedGuests = Number(searchParams.get('guests'));
    setSearchText(searchQuery);
    setAppliedQuery(searchQuery);
    setMaxPrice(Number.isFinite(parsedMaxPrice) && parsedMaxPrice >= 1000
      ? Math.min(parsedMaxPrice, DEFAULT_MAX_PRICE)
      : DEFAULT_MAX_PRICE);
    setMinimumGuests(Number.isInteger(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 6
      ? parsedGuests
      : 1);
    setRoomType(searchParams.get('roomType') || '');
    setSelectedAmenities(searchParams.getAll('amenity'));
    setSortOrder(searchParams.get('sort') || 'recommended');
    setSortedByDistance(false);

    // Prepare API params
    const apiParams = {};
    if (searchQuery) {
      console.log('AllListings: Searching for:', searchQuery);
      apiParams.search = searchQuery;
    } else {
      console.log('AllListings: No search query found');
    }

    const lat = searchParams.get('lat');
    const lon = searchParams.get('lon');
    const equipment = searchParams.get('equipment');
    const capacity = searchParams.get('capacity');

    let fetchPromise;

    if (lat && lon) {
      console.log(`AllListings: Searching nearby (${lat}, ${lon})`);
      fetchPromise = fetchNearbyRooms(lat, lon);
    } else if (equipment || capacity) {
      console.log('AllListings: Using Advanced Search (MCRSFA)');
      fetchPromise = fetchAdvancedSearchRooms({
        keyword: searchQuery,
        equipment,
        capacity,
        ...apiParams // pass other params if needed
      });
    } else {
      fetchPromise = fetchRooms(apiParams);
    }

    fetchPromise
      .then(data => {
        if (mounted) {
          const fetchedRooms = Array.isArray(data) ? data : [];
          setRooms(fetchedRooms);
          setDefaultRooms(fetchedRooms);
        }
      })
      .catch(err => { if (mounted) setError(err.message || 'Failed to load listings'); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [location.search]);

  const filteredRooms = useMemo(() => {
    const query = appliedQuery.toLowerCase();
    const results = rooms.filter((room) => {
      const searchableText = [
        room.title,
        room.location,
        room.address,
        room.city,
        room.roomType,
        room.description
      ].filter(Boolean).join(' ').toLowerCase();

      if (query && !searchableText.includes(query)) return false;

      const price = Number(room.price);
      if (maxPrice < DEFAULT_MAX_PRICE && Number.isFinite(price) && price > maxPrice) return false;

      const capacity = Number(room.maxOccupants || room.capacity);
      if (minimumGuests > 1 && capacity > 0 && capacity < minimumGuests) return false;

      if (roomType && !(room.roomType || '').toLowerCase().includes(roomType.toLowerCase())) return false;

      const roomAmenities = Array.isArray(room.amenities)
        ? room.amenities
        : Object.entries(room.amenities || {}).filter(([, enabled]) => enabled).map(([name]) => name);
      const metadata = [room.description, room.equipment, room.roomType, ...roomAmenities]
        .filter(Boolean).join(' ').toLowerCase();

      return selectedAmenities.every((value) => {
        const filter = AMENITY_FILTERS.find((item) => item.value === value);
        return !filter || filter.keywords.some((keyword) => metadata.includes(keyword));
      });
    });

    if (sortOrder === 'price-low') {
      return results.sort((a, b) => Number(a.price || Infinity) - Number(b.price || Infinity));
    }
    if (sortOrder === 'price-high') {
      return results.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }
    if (sortOrder === 'newest') {
      return results.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return results;
  }, [rooms, appliedQuery, maxPrice, minimumGuests, roomType, selectedAmenities, sortOrder]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams(location.search);
    ['lat', 'lon', 'equipment', 'capacity'].forEach((key) => params.delete(key));
    const query = searchText.trim();
    if (query) params.set('search', query);
    else params.delete('search');
    const queryString = params.toString();
    navigate(queryString ? `/listings?${queryString}` : '/listings');
  };

  const handleApplyFilters = () => {
    const params = new URLSearchParams(location.search);
    const query = searchText.trim();
    if (query) params.set('search', query);
    else params.delete('search');

    if (maxPrice < DEFAULT_MAX_PRICE) params.set('maxPrice', String(maxPrice));
    else params.delete('maxPrice');
    if (minimumGuests > 1) params.set('guests', String(minimumGuests));
    else params.delete('guests');
    if (roomType) params.set('roomType', roomType);
    else params.delete('roomType');
    params.delete('amenity');
    selectedAmenities.forEach((value) => params.append('amenity', value));
    if (sortOrder !== 'recommended') params.set('sort', sortOrder);
    else params.delete('sort');

    const queryString = params.toString();
    navigate(queryString ? `/listings?${queryString}` : '/listings');
    setFiltersOpen(false);
  };

  const handleClearFilters = () => {
    setMaxPrice(DEFAULT_MAX_PRICE);
    setMinimumGuests(1);
    setRoomType('');
    setSelectedAmenities([]);
    setSortOrder('recommended');
    const query = searchText.trim();
    navigate(query ? `/listings?search=${encodeURIComponent(query)}` : '/listings');
    setFiltersOpen(false);
  };

  const toggleAmenity = (value) => {
    setSelectedAmenities((current) => current.includes(value)
      ? current.filter((amenity) => amenity !== value)
      : [...current, value]);
  };

  // Handle "Show Rooms Near Me" click
  const handleSortNearMe = () => {
    if (sortedByDistance) {
      setRooms(defaultRooms);
      setSortedByDistance(false);
      return;
    }

    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser', 'error');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude: userLat, longitude: userLon } = position.coords;

        // Sort rooms: closest first, then those without location
        const sortedRooms = rooms
          .map((room) => {
            const hasLocation = room.latitude != null && room.longitude != null;
            return {
              ...room,
              distanceKm: hasLocation
                ? haversineDistance(userLat, userLon, Number(room.latitude), Number(room.longitude))
                : undefined
            };
          })
          .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

        setRooms(sortedRooms);
        setSortedByDistance(true);
        setIsLocating(false);
        showToast('Rooms sorted by distance to you!', 'success');
      },
      (geoError) => {
        console.error('Error fetching location:', geoError);
        setIsLocating(false);
        let msg = 'Unable to retrieve your location.';
        if (geoError.code === 1) msg = 'Location permission denied.';
        showToast(msg, 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="alllistings-root">
      <section className="alllistings-search-hero" aria-labelledby="search-page-title">
        <div className="alllistings-search-copy">
          <span className="alllistings-eyebrow">SAJILOSTAY · FIND YOUR STAY</span>
          <h1 id="search-page-title">Find a room that feels like home</h1>
          <p>Explore thoughtfully listed stays across Nepal and refine your search around what matters most.</p>
        </div>
        <form className="alllistings-search-form" role="search" onSubmit={handleSearchSubmit}>
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            aria-label="Search rooms by city or keyword"
            placeholder="Search a city, neighborhood, or room"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <button type="submit">Search rooms</button>
        </form>
      </section>

      <div className="alllistings-results-heading">
        <div className="alllistings-results-copy">
          <span className="alllistings-eyebrow">ROOMS & STAYS</span>
          <h2 className="alllistings-heading">
            {appliedQuery ? `Rooms in ${appliedQuery}` : 'Explore all rooms'}
          </h2>
          <p className="alllistings-result-count" aria-live="polite">
            {loading ? 'Finding stays…' : `${filteredRooms.length} ${filteredRooms.length === 1 ? 'stay' : 'stays'} found`}
          </p>
        </div>

        <div className="alllistings-actions">
          <button
            type="button"
            className="alllistings-filter-toggle"
            aria-expanded={filtersOpen}
            aria-controls="room-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <FaFilter aria-hidden="true" /> Filters
          </button>
          <label className="alllistings-sort">
            <span>Sort by</span>
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="recommended">Recommended</option>
              <option value="newest">Newest</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
          </label>
          <button
            type="button"
            className={`alllistings-map-toggle ${showMap ? 'active' : ''}`}
            aria-pressed={showMap}
            onClick={() => setShowMap((visible) => !visible)}
          >
            {showMap ? 'Hide map' : 'Show map'}
          </button>
          <button
            type="button"
            className="alllistings-nearby-toggle"
            onClick={handleSortNearMe}
            disabled={isLocating}
          >
            <FaLocationArrow aria-hidden="true" />
            {isLocating ? 'Locating…' : (sortedByDistance ? 'Clear near me' : 'Near me')}
          </button>
        </div>
      </div>

      {error && <div className="alllistings-error" role="alert">{error}</div>}

      <div className={`alllistings-content-wrapper ${showMap ? 'split-view' : ''}`}>
        <aside id="room-filters" className={`alllistings-filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Filter room results">
          <div className="alllistings-filter-heading">
            <div>
              <h2>Refine your search</h2>
              <p>Adjust your stay preferences.</p>
            </div>
            <button type="button" onClick={handleClearFilters}>Clear</button>
          </div>

          <label className="alllistings-filter-label" htmlFor="max-price">
            <span>Monthly budget</span>
            <strong>{maxPrice === DEFAULT_MAX_PRICE ? 'Any budget' : `Up to NPR ${maxPrice.toLocaleString()}`}</strong>
          </label>
          <input
            id="max-price"
            className="alllistings-range"
            type="range"
            min="1000"
            max={DEFAULT_MAX_PRICE}
            step="1000"
            value={maxPrice}
            onChange={(event) => setMaxPrice(Number(event.target.value))}
          />

          <label className="alllistings-filter-label" htmlFor="minimum-guests">Guests</label>
          <select
            id="minimum-guests"
            className="alllistings-filter-select"
            value={minimumGuests}
            onChange={(event) => setMinimumGuests(Number(event.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((count) => (
              <option key={count} value={count}>{count === 1 ? 'Any guest count' : `At least ${count} guests`}</option>
            ))}
          </select>

          <label className="alllistings-filter-label" htmlFor="room-type">Room type</label>
          <select
            id="room-type"
            className="alllistings-filter-select"
            value={roomType}
            onChange={(event) => setRoomType(event.target.value)}
          >
            <option value="">All room types</option>
            {ROOM_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>

          <fieldset className="alllistings-amenity-filters">
            <legend>Features</legend>
            {AMENITY_FILTERS.map((amenity) => (
              <label key={amenity.value}>
                <input
                  type="checkbox"
                  checked={selectedAmenities.includes(amenity.value)}
                  onChange={() => toggleAmenity(amenity.value)}
                />
                <span>{amenity.label}</span>
              </label>
            ))}
          </fieldset>

          <button type="button" className="alllistings-apply-filters" onClick={handleApplyFilters}>
            Apply filters
          </button>
        </aside>

        <div className="listings-side">
          <div className="alllistings-grid">
            {loading ? (
              // Skeleton Cards
              Array(6).fill(0).map((_, i) => (
                <div key={i} className="alllistings-card skeleton-card">
                  <Skeleton height="200px" borderRadius="12px 12px 0 0" />
                  <div className="alllistings-body">
                    <Skeleton width="80%" height="24px" className="mb-2" />
                    <Skeleton width="60%" height="16px" className="mb-4" />
                    <Skeleton width="100%" height="60px" className="mb-4" />
                    <div className="alllistings-footer">
                      <Skeleton width="30%" height="24px" />
                      <Skeleton width="20%" height="16px" />
                    </div>
                  </div>
                </div>
              ))
            ) : filteredRooms.length === 0 ? (
              <div className="alllistings-empty">
                <h3>No stays match your search</h3>
                <p>Try a different location or clear a filter to see more rooms.</p>
                <button type="button" onClick={handleClearFilters}>Clear filters</button>
              </div>
            ) : (
              filteredRooms.map(room => (
                <Link key={room._id} to={`/listings/${room._id}`} className="alllistings-card" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="alllistings-thumb">
                    {room.imageUrl || (room.images && room.images[0]) ? (
                      <img src={room.imageUrl || room.images[0]} alt={room.title} />
                    ) : (
                      <div className="alllistings-noimage">No image</div>
                    )}
                    {room.isVerified && (
                      <span className="alllistings-verified">Verified stay</span>
                    )}
                    {room.distanceKm !== undefined && (
                      <div style={{
                        position: 'absolute', bottom: 10, right: 10,
                        background: 'rgba(0,0,0,0.7)', color: '#fff',
                        padding: '4px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 600
                      }}>
                        {room.distanceKm < 1 ? `${(room.distanceKm * 1000).toFixed(0)}m` : `${room.distanceKm.toFixed(1)} km`} away
                      </div>
                    )}
                  </div>
                  <div className="alllistings-body">
                    <h3 className="alllistings-title">{room.title}</h3>
                    <div className="alllistings-meta">{room.location} • <span className="alllistings-price">NPR {room.price?.toLocaleString()}</span></div>
                    <p className="alllistings-desc">{room.description?.slice(0, 140)}{room.description?.length > 140 ? '…' : ''}</p>
                    <div className="alllistings-tags">
                      {room.roomType && <span>{room.roomType}</span>}
                      {Array.isArray(room.amenities) && room.amenities.slice(0, 2).map((amenity) => (
                        <span key={amenity}>{amenity}</span>
                      ))}
                    </div>
                    <div className="alllistings-footer">
                      <span className={`status-badge status-${room.status || 'unknown'}`}>{room.status || 'unknown'}</span>
                      <span className="alllistings-date">{new Date(room.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {showMap && (
          <div className="map-side">
            <MapView rooms={filteredRooms} />
          </div>
        )}
      </div>
    </div>
  );
}
