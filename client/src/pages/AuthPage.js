import React, { useState, useEffect, useRef } from 'react';
import { FaArrowLeft, FaUser, FaLock, FaEnvelope, FaPhone, FaCamera, FaTimes } from 'react-icons/fa';
import { Link, useNavigate, useLocation } from 'react-router-dom';


import { useUser } from '../context/UserContext';
import './Login.css';

export default function AuthPage({ onNavigate }) {
    const [mode, setMode] = useState('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [phone, setPhone] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [avatar, setAvatar] = useState(null);
    const [avatarPreview, setAvatarPreview] = useState(null);
    
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const { user, login, register } = useUser();
    const navigate = useNavigate();
    const location = useLocation();
    const fileInputRef = useRef(null);

    useEffect(() => {
        if (user) {
            navigate('/');
        }
        if (location.state?.error) {
            setError(location.state.error);
            window.history.replaceState({}, document.title);
        }
    }, [user, navigate, location.state]);

    const handleAvatarChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setAvatar(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setAvatarPreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const removeAvatar = () => {
        setAvatar(null);
        setAvatarPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        if (mode === 'register') {
            if (password !== confirmPassword) {
                setError('Passwords do not match');
                return;
            }
        }

        setLoading(true);
        try {
            if (mode === 'login') {
                await login(email, password);
                setSuccess('Login successful!');
            } else {
                const formData = new FormData();
                formData.append('email', email);
                formData.append('password', password);
                formData.append('phone', phone);
                formData.append('firstName', firstName);
                formData.append('lastName', lastName);
                if (avatar) {
                    formData.append('avatar', avatar);
                }
                
                await register(formData);
                setSuccess('Registration successful!');
            }
            // Reset form
            setEmail('');
            setPassword('');
            setConfirmPassword('');
            setPhone('');
            setFirstName('');
            setLastName('');
            setAvatar(null);
            setAvatarPreview(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="login-bg">
            <div className={`login-card ${mode === 'register' ? 'register-mode' : ''}`}>
                <aside className="login-visual">
                    <Link to="/" className="login-brand" aria-label="SajiloStay home">
                        <img src="/logo-sajilostay-icon.svg" alt="" />
                        <span>SajiloStay</span>
                    </Link>
                    <div className="login-visual-copy">
                        <span className="login-visual-kicker">A place to call yours</span>
                        <h2>Make room for <em>what’s next.</em></h2>
                        <p>Find a stay that feels right, with a simpler way to discover rooms across Nepal.</p>
                    </div>
                    <div className="login-visual-footer">
                        <span className="login-visual-location"><i /> Thoughtful stays, closer to home</span>
                        <span className="login-visual-index">01 <i /> 03</span>
                    </div>
                </aside>

                <section className="login-content" aria-labelledby="login-title">
                    <Link to="/" className="login-back-link"><FaArrowLeft /> Back to home</Link>
                    <div className="login-form-heading">
                        <span className="login-eyebrow">WELCOME TO SAJILOSTAY</span>
                        <h1 className="login-title" id="login-title">
                            {mode === 'login' ? 'Welcome back' : 'Create your account'}
                        </h1>
                        <p>
                            {mode === 'login'
                                ? 'Sign in to pick up where you left off.'
                                : 'Join our community and find your next stay.'}
                        </p>
                    </div>

                    <div className="login-mode-toggle" role="tablist" aria-label="Account action">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'login'}
                            className={mode === 'login' ? 'active' : ''}
                            onClick={() => setMode('login')}
                        >
                            Sign in
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'register'}
                            className={mode === 'register' ? 'active' : ''}
                            onClick={() => setMode('register')}
                        >
                            Create account
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="login-form" autoComplete="on">
                    {mode === 'register' && (
                        <>
                            <div className="avatar-upload-container">
                                <button
                                    type="button"
                                    className="avatar-preview-wrapper"
                                    onClick={() => fileInputRef.current.click()}
                                    aria-label={avatarPreview ? 'Change profile photo' : 'Upload profile photo'}
                                >
                                    {avatarPreview ? (
                                        <img src={avatarPreview} alt="Avatar preview" className="avatar-preview-img" />
                                    ) : (
                                        <div className="avatar-placeholder">
                                            <FaCamera className="camera-icon" />
                                            <span>Add a photo</span>
                                        </div>
                                    )}
                                </button>
                                {avatarPreview && (
                                    <button type="button" className="remove-avatar-btn" onClick={removeAvatar} aria-label="Remove profile photo">
                                        <FaTimes />
                                    </button>
                                )}
                                <input 
                                    type="file" 
                                    ref={fileInputRef} 
                                    onChange={handleAvatarChange} 
                                    accept="image/*" 
                                    style={{ display: 'none' }} 
                                />
                            </div>

                            <div className="login-input-row">
                                <div className="login-input-group">
                                    <label htmlFor="firstName">First Name</label>
                                    <div className="login-input-wrapper">
                                        <FaUser className="login-input-icon" />
                                        <input
                                            id="firstName"
                                            type="text"
                                            value={firstName}
                                            onChange={e => setFirstName(e.target.value)}
                                            required
                                            placeholder=""
                                        />
                                    </div>
                                </div>
                                <div className="login-input-group">
                                    <label htmlFor="lastName">Last Name</label>
                                    <div className="login-input-wrapper">
                                        <FaUser className="login-input-icon" />
                                        <input
                                            id="lastName"
                                            type="text"
                                            value={lastName}
                                            onChange={e => setLastName(e.target.value)}
                                            required
                                            placeholder=""
                                        />
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    <div className="login-input-group">
                        <label htmlFor="email">Email Address</label>
                        <div className="login-input-wrapper">
                            <FaEnvelope className="login-input-icon" />
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                required
                                autoComplete="email"
                                placeholder="name@example.com"
                            />
                        </div>
                    </div>

                    {mode === 'register' && (
                        <div className="login-input-group">
                            <label htmlFor="phone">Phone Number</label>
                            <div className="login-input-wrapper">
                                <FaPhone className="login-input-icon" />
                                <input
                                    id="phone"
                                    type="tel"
                                    value={phone}
                                    onChange={e => setPhone(e.target.value)}
                                    required
                                    autoComplete="tel"
                                    placeholder="+977 98XXXXXXXX"
                                />
                            </div>
                        </div>
                    )}

                    <div className={mode === 'register' ? 'login-input-row' : ''}>
                        <div className="login-input-group">
                            <label htmlFor="password">Password</label>
                            <div className="login-input-wrapper">
                                <FaLock className="login-input-icon" />
                                <input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    required
                                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        {mode === 'register' && (
                            <div className="login-input-group">
                                <label htmlFor="confirmPassword">Confirm Password</label>
                                <div className="login-input-wrapper">
                                    <FaLock className="login-input-icon" />
                                    <input
                                        id="confirmPassword"
                                        type="password"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        required
                                        autoComplete="new-password"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {error && <div className="login-error animation-shake" role="alert">{error}</div>}
                    {success && <div className="login-success animation-fade-in" role="status">{success}</div>}
                    
                    <button
                        type="submit"
                        className="login-btn"
                        disabled={loading}
                    >
                        {loading ? (mode === 'login' ? 'Signing In...' : 'Creating Account...') : (mode === 'login' ? 'Sign In' : 'Create Account')}
                    </button>
                </form>

                    <div className="login-links">
                        <span>{mode === 'login' ? 'New to SajiloStay?' : 'Already have an account?'}</span>
                        <button
                            type="button"
                            className="login-link-btn"
                            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                        >
                            {mode === 'login' ? 'Create an account' : 'Sign in'}
                        </button>
                    </div>
                    <p className="login-terms">By continuing, you agree to our terms and privacy policy.</p>
                </section>
            </div>
        </main>
    );
}
 