import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaArrowRight,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaSearch,
  FaShieldAlt,
  FaStar,
} from 'react-icons/fa';
import { fetchRooms } from '../api';
import '../styles/pages/home.css';

const featuredRooms = [
  {
    img: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85',
    title: 'The Courtyard Residence',
    location: 'Lalitpur',
    price: 'Rs. 18,000',
    label: 'Popular',
  },
  {
    img: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85',
    title: 'A quiet place in the hills',
    location: 'Pokhara',
    price: 'Rs. 12,500',
    label: 'Great views',
  },
  {
    img: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=85',
    title: 'Light-filled city apartment',
    location: 'Kathmandu',
    price: 'Rs. 22,000',
    label: 'Move-in ready',
  },
];

const popularCities = [
  {
    name: 'Kathmandu',
    count: '120+ places',
    img: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Pokhara',
    count: '80+ places',
    img: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Lalitpur',
    count: '60+ places',
    img: 'https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Chitwan',
    count: '40+ places',
    img: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=900&q=85',
  },
];

const steps = [
  {
    number: '01',
    title: 'Find your fit',
    text: 'Search real rooms by city, budget, and the details that matter to you.',
  },
  {
    number: '02',
    title: 'Meet your host',
    text: 'Get in touch directly, ask questions, and arrange a visit with confidence.',
  },
  {
    number: '03',
    title: 'Feel at home',
    text: 'Choose your favourite place and make your next move a little easier.',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [liveFeatured, setLiveFeatured] = useState([]);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadFeatured() {
      try {
        const rooms = await fetchRooms({ limit: 3, includeBooked: false });
        if (!mounted) return;

        setLiveFeatured((rooms || []).slice(0, 3).map((room) => ({
          id: room._id || room.id,
          img: (room.images && room.images[0]) || room.imageUrl || featuredRooms[0].img,
          title: room.title || room.name || 'A place to call home',
          location: (room.location && room.location.city) || room.location || 'Nepal',
          price: room.price ? `Rs. ${room.price}` : room.priceText || 'Ask for price',
          raw: room,
        })));
      } catch (error) {
        console.warn('Failed to load featured rooms', error);
        if (mounted) setLiveFeatured([]);
      }
    }

    loadFeatured();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSearch = (event) => {
    if (event) event.preventDefault();
    const query = searchQuery.trim();
    navigate(query ? `/listings?search=${encodeURIComponent(query)}` : '/listings');
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      window.alert('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        navigate(`/listings?lat=${coords.latitude}&lon=${coords.longitude}`);
      },
      (error) => {
        console.error('Error fetching location:', error);
        setIsLocating(false);
        window.alert('Unable to retrieve your location. Please allow location access.');
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };

  const rooms = liveFeatured.length ? liveFeatured : featuredRooms;

  return (
    <div className="evergreen-home">
      <section className="evergreen-hero">
        <div className="evergreen-hero-copy">
          <div className="evergreen-eyebrow">
            <span className="evergreen-eyebrow-mark" />
            A better way to find your place
          </div>
          <h1>
            Find a space
            <br />
            that feels like <em>you.</em>
          </h1>
          <p className="evergreen-hero-description">
            From a sunny room in the city to a slower life by the hills, find your next home in Nepal.
          </p>
          <form className="evergreen-search" onSubmit={handleSearch}>
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              placeholder="Try Kathmandu, Pokhara..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search by city, area, or property"
            />
            <button type="submit">Find a room <FaArrowRight aria-hidden="true" /></button>
          </form>
          <button
            className="evergreen-nearby"
            onClick={handleNearMe}
            disabled={isLocating}
            type="button"
          >
            <FaMapMarkerAlt aria-hidden="true" />
            {isLocating ? 'Finding your location...' : 'Explore places near me'}
          </button>
          <div className="evergreen-hero-proof">
            <div className="evergreen-avatar-stack" aria-hidden="true">
              <span>A</span><span>P</span><span>S</span>
            </div>
            <p><strong>A place for every chapter.</strong><br />Made for life in Nepal.</p>
          </div>
        </div>

        <div className="evergreen-hero-visual">
          <img
            className="evergreen-hero-image"
            src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1500&q=90"
            alt="Warm, sunlit modern home surrounded by greenery"
          />
          <div className="evergreen-image-caption">
            <span className="evergreen-caption-icon"><FaMapMarkerAlt aria-hidden="true" /></span>
            <span><strong>Find your own corner</strong><small>Thoughtful stays, all over Nepal</small></span>
            <span className="evergreen-caption-arrow"><FaArrowRight aria-hidden="true" /></span>
          </div>
          <div className="evergreen-rating">
            <span><FaStar aria-hidden="true" /></span>
            <strong>4.9</strong>
            <small>loved by our community</small>
          </div>
          <span className="evergreen-hero-index">01 <i /> 03</span>
        </div>
      </section>

      <section className="evergreen-trust" aria-label="SajiloStay benefits">
        <div><FaCheckCircle aria-hidden="true" /><span>Verified places</span></div>
        <span className="evergreen-trust-divider" />
        <div><FaShieldAlt aria-hidden="true" /><span>Secure, direct bookings</span></div>
        <span className="evergreen-trust-divider" />
        <div><FaStar aria-hidden="true" /><span>Made for local living</span></div>
      </section>

      <section className="evergreen-section evergreen-featured">
        <div className="evergreen-section-heading">
          <div>
            <span className="evergreen-kicker">A good place to start</span>
            <h2>Places with a little <em>something extra.</em></h2>
          </div>
          <button className="evergreen-text-link" onClick={() => navigate('/listings')} type="button">
            Explore all rooms <FaArrowRight aria-hidden="true" />
          </button>
        </div>
        <div className="evergreen-listing-grid">
          {rooms.map((room, index) => (
            <button
              className="evergreen-listing-card"
              key={room.id || room.title}
              onClick={() => navigate(room.id ? `/listings/${room.id}` : '/listings')}
              type="button"
            >
              <span className="evergreen-listing-image-wrap">
                <img src={room.img} alt={room.title} loading="lazy" />
                <span className="evergreen-listing-badge">{room.label || 'Just listed'}</span>
                <span className="evergreen-listing-number">0{index + 1}</span>
              </span>
              <span className="evergreen-listing-details">
                <span className="evergreen-listing-location"><FaMapMarkerAlt aria-hidden="true" /> {room.location}</span>
                <strong>{room.title}</strong>
                <span className="evergreen-listing-price">{room.price}<small> / month</small></span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="evergreen-city-section">
        <div className="evergreen-section evergreen-cities">
          <div className="evergreen-section-heading">
            <div>
              <span className="evergreen-kicker">Room to roam</span>
              <h2>Find your rhythm <em>in the city.</em></h2>
            </div>
            <p>Every neighbourhood has a story.<br />Find the one that feels like yours.</p>
          </div>
          <div className="evergreen-city-grid">
            {popularCities.map((city, index) => (
              <button
                className={`evergreen-city-card evergreen-city-card-${index + 1}`}
                key={city.name}
                onClick={() => navigate(`/listings?search=${encodeURIComponent(city.name)}`)}
                type="button"
                style={{ backgroundImage: `linear-gradient(180deg, transparent 34%, rgba(12, 16, 11, .72) 100%), url("${city.img}")` }}
              >
                <span className="evergreen-city-copy"><small>{city.count}</small><strong>{city.name}</strong></span>
                <span className="evergreen-city-arrow"><FaArrowRight aria-hidden="true" /></span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="evergreen-section evergreen-steps">
        <div className="evergreen-section-heading">
          <div>
            <span className="evergreen-kicker">Simple from the start</span>
            <h2>Your next chapter, <em>in three steps.</em></h2>
          </div>
        </div>
        <div className="evergreen-step-grid">
          {steps.map((step) => (
            <article className="evergreen-step" key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="evergreen-host-cta">
        <div className="evergreen-host-image">
          <img
            src="https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85"
            alt="A welcoming, light-filled home ready for a new resident"
            loading="lazy"
          />
        </div>
        <div className="evergreen-host-copy">
          <span className="evergreen-kicker">A home for someone new</span>
          <h2>Have a room to share?</h2>
          <p>Meet thoughtful people looking for a place to belong. Listing your space is simple, and your next great tenant could be just around the corner.</p>
          <button onClick={() => navigate('/post-room')} type="button">
            List your room <FaArrowRight aria-hidden="true" />
          </button>
        </div>
      </section>

      <section className="evergreen-community">
        <span className="evergreen-kicker">A little note from us</span>
        <div className="evergreen-community-stars" aria-label="Five stars">
          {[1, 2, 3, 4, 5].map((star) => <FaStar key={star} aria-hidden="true" />)}
        </div>
        <blockquote>“The right place doesn't just give you a room. It gives you a whole new way to feel at home.”</blockquote>
        <p>SajiloStay community</p>
      </section>
    </div>
  );
}
