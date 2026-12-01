import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaSearch, FaTimes } from 'react-icons/fa';


import { useUser } from '../context/UserContext';
import '../styles/pages/home.css';
import AdvancedSearchFilter from './AdvancedSearchFilter';
import NotificationButton from './NotificationButton';

export default function UniversalNavbar() {
    const location = useLocation();
    const navigate = useNavigate();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const { user, logout } = useUser();
    const dropdownRef = useRef();
    const [searchOpen, setSearchOpen] = useState(false);
    const currentSearchParams = new URLSearchParams(location.search);
    const parsedMaxPrice = Number(currentSearchParams.get('maxPrice'));
    const parsedGuests = Number(currentSearchParams.get('guests'));

    // Close dropdown on outside click
    useEffect(() => {
        if (!dropdownOpen) return;
        function handleClick(e) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setDropdownOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [dropdownOpen]);


    // Toggle scrolled state to apply shadow/blur when user scrolls
    useEffect(() => {
        function onScroll() {
            setScrolled(window.scrollY > 8);
        }
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const handleLogout = async () => {
        await logout();
        setDropdownOpen(false);
        navigate('/');
    };

    return (
        <header className={`wc-navbar ${scrolled ? 'scrolled' : ''}`}>
            <div className="wc-navbar-inner">
                <Link to="/" className="wc-navbar-logo" aria-label="SajiloStay home">
                    <img src="/logo-sajilostay-compact.svg" alt="SajiloStay — Find Your Perfect Room" />
                </Link>
                <nav className={`wc-navbar-links ${mobileOpen ? 'open' : ''}`}>
                    <Link to="/" className={location.pathname === '/' ? 'active' : ''}>Home</Link>
                    <Link to="/about" className={location.pathname === '/about' ? 'active' : ''}>About</Link>
                    <Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''}>Contact</Link>
                    <Link to="/listings" className={location.pathname === '/listings' ? 'active' : ''}>Listings</Link>
                    <Link to="/post-room" className={location.pathname === '/post-room' ? 'active' : ''}>List Your Room</Link>
                </nav>
                {/* Notification button (for landlords) */}
                <NotificationButton />


                {/* Search Button */}
                <button
                    className="wc-navbar-search-btn"
                    aria-label="Search rooms"
                    onClick={() => setSearchOpen(true)}
                >
                    <FaSearch style={{ marginRight: 8, fontSize: '1.1em' }} />
                    Search Rooms
                </button>

                {/* Auth/Profile Button */}
                <div className="wc-navbar-auth">
                    {!user ? (
                        <button
                            className="wc-navbar-login-btn"
                            onClick={() => navigate('/auth')}
                            aria-label="Login"
                        >
                            Login
                        </button>
                    ) : (
                        <div className="wc-navbar-profile-wrapper" ref={dropdownRef}>
                            <button
                                className="wc-navbar-profile-btn"
                                onClick={() => setDropdownOpen((o) => !o)}
                                aria-label="User menu"
                                aria-haspopup="true"
                                aria-expanded={dropdownOpen}
                                tabIndex={0}
                            >
                                {user.avatar ? (
                                    <img src={user.avatar} alt="Profile" className="wc-navbar-profile-pic" />
                                ) : (
                                    <span className="wc-navbar-profile-initial">
                                        {user.firstName?.[0]?.toUpperCase() || user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'U'}
                                    </span>
                                )}
                            </button>
                            {dropdownOpen && (
                                <div className="wc-navbar-profile-dropdown" role="menu">
                                    <div className="wc-navbar-profile-info">
                                        {user.avatar ? (
                                            <img src={user.avatar} alt="Profile" className="wc-navbar-profile-pic-lg" />
                                        ) : (
                                            <span className="wc-navbar-profile-initial-lg">
                                                {user.firstName?.[0]?.toUpperCase() || user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'U'}
                                            </span>
                                        )}
                                        <div className="wc-navbar-profile-details">
                                            <div className="wc-navbar-profile-name">{user.name}</div>
                                            <div className="wc-navbar-profile-email">{user.email}</div>
                                        </div>
                                    </div>
                                    <button className="wc-navbar-profile-dropdown-link" onClick={() => { navigate('/profile'); setDropdownOpen(false); }}>Profile</button>
                                    <button className="wc-navbar-profile-dropdown-link" onClick={handleLogout}>Logout</button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <button className="wc-navbar-hamburger" onClick={() => setMobileOpen(m => !m)} aria-label="Menu">
                    <span className="wc-navbar-hamburger-icon">☰</span>
                </button>
                {mobileOpen && <div className="wc-navbar-backdrop" onClick={() => setMobileOpen(false)} />}
            </div>
            {/* Search Panel Below Navbar */}
            {searchOpen && (
                <div className="wc-navbar-search-panel" role="region" aria-label="Room search">
                    <button
                        type="button"
                        className="wc-navbar-search-close"
                        onClick={() => setSearchOpen(false)}
                        aria-label="Close search panel"
                    >
                        <FaTimes />
                    </button>
                    <div className="wc-navbar-search-inner">
                        <span className="wc-navbar-search-eyebrow">DISCOVER YOUR NEXT STAY</span>
                        <h2 className="wc-navbar-search-title" id="room-search-title">Find a room that feels like home</h2>
                        <p className="wc-navbar-search-description">Search by location, budget, guest count, and the details that matter to you.</p>
                        <div className="wc-navbar-search-form">
                            <AdvancedSearchFilter
                                initialFilters={{
                                    location: currentSearchParams.get('search') || '',
                                    maxPrice: Number.isFinite(parsedMaxPrice) && parsedMaxPrice >= 1000
                                        ? Math.min(parsedMaxPrice, 100000)
                                        : 100000,
                                    guests: {
                                        adults: Number.isInteger(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 6
                                            ? parsedGuests
                                            : 1
                                    },
                                    tags: currentSearchParams.getAll('amenity')
                                }}
                                onSearch={(filters) => {
                                    const params = new URLSearchParams();
                                    const query = filters.location.trim();
                                    if (query) params.set('search', query);
                                    if (filters.maxPrice < 100000) params.set('maxPrice', String(filters.maxPrice));
                                    if (filters.guests.adults > 1) params.set('guests', String(filters.guests.adults));
                                    filters.tags.forEach((tag) => params.append('amenity', tag));
                                    setSearchOpen(false);
                                    const queryString = params.toString();
                                    navigate(queryString ? `/listings?${queryString}` : '/listings');
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
} 