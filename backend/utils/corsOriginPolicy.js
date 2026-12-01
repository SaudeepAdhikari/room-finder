const LOCAL_CLIENT_ORIGINS = [
    'http://localhost:3000',
    'http://127.0.0.1:3000'
];

function normalizeOrigin(value) {
    try {
        const parsed = new URL(value);
        return ['http:', 'https:'].includes(parsed.protocol) ? parsed.origin : null;
    } catch (error) {
        return null;
    }
}

function createAllowedOrigins(env = process.env) {
    const isProduction = env.NODE_ENV === 'production';
    const configuredOrigins = [
        env.CLIENT_URL || env.REACT_APP_CLIENT_URL,
        ...(env.CLIENT_ORIGINS || '').split(',')
    ].filter(value => value && value.trim());

    if (env.ALLOW_ALL_ORIGINS === 'true' && isProduction) {
        throw new Error('ALLOW_ALL_ORIGINS cannot be enabled in production.');
    }
    if (!isProduction) configuredOrigins.push(...LOCAL_CLIENT_ORIGINS);

    const allowedOrigins = new Set(configuredOrigins.map(value => {
        const candidate = value.trim();
        if (candidate === '*') {
            throw new Error('Wildcard client origins are not supported with credentialed requests.');
        }
        const origin = normalizeOrigin(candidate);
        if (!origin) throw new Error(`Invalid client origin: ${value}`);

        const hostname = new URL(origin).hostname;
        if (isProduction && ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname)) {
            throw new Error('Loopback client origins are not allowed in production.');
        }
        return origin;
    }));

    if (isProduction && allowedOrigins.size === 0) {
        throw new Error('Configure CLIENT_URL or CLIENT_ORIGINS before starting in production.');
    }
    return allowedOrigins;
}

module.exports = { createAllowedOrigins, normalizeOrigin };
