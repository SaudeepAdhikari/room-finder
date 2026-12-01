const test = require('node:test');
const assert = require('node:assert/strict');
const Booking = require('../models/Booking');
const User = require('../models/User');
const esewaController = require('../controllers/esewaController');
const { requireAdminAuth } = require('../middleware/authMiddleware');
const bookingsRouter = require('../routes/bookings');
const { createAllowedOrigins, normalizeOrigin } = require('../utils/corsOriginPolicy');

function responseRecorder() {
    return {
        statusCode: null,
        body: null,
        clearedCookies: [],
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
        clearCookie(name, options) {
            this.clearedCookies.push({ name, options });
        }
    };
}

test('development CORS allows localhost page origins without allowing the proxy target as an origin', () => {
    const allowedOrigins = createAllowedOrigins({
        NODE_ENV: 'development',
        CLIENT_URL: 'http://localhost:3000',
        CLIENT_ORIGINS: ''
    });

    assert.equal(allowedOrigins.has(normalizeOrigin('http://localhost:3000')), true);
    assert.equal(allowedOrigins.has(normalizeOrigin('http://127.0.0.1:3000')), true);
    assert.equal(allowedOrigins.has(normalizeOrigin('http://127.0.0.1:5000')), false);
});

test('production CORS remains limited to configured origins', () => {
    const allowedOrigins = createAllowedOrigins({
        NODE_ENV: 'production',
        CLIENT_URL: 'https://client.example.test',
        CLIENT_ORIGINS: 'https://admin.example.test'
    });

    assert.deepEqual([...allowedOrigins], ['https://client.example.test', 'https://admin.example.test']);
    assert.throws(() => createAllowedOrigins({
        NODE_ENV: 'production',
        ALLOW_ALL_ORIGINS: 'true',
        CLIENT_URL: 'https://client.example.test'
    }), /ALLOW_ALL_ORIGINS/);
});

test('mock payment confirmation is disabled outside isolated test mode', async () => {
    const route = bookingsRouter.stack.find(layer => layer.route && layer.route.path === '/verify-payment').route;
    const handler = route.stack[1].handle;
    const previousNodeEnv = process.env.NODE_ENV;
    const previousMockFlag = process.env.ENABLE_MOCK_PAYMENTS;
    process.env.ENABLE_MOCK_PAYMENTS = 'true';

    try {
        for (const nodeEnv of ['production', 'development']) {
            process.env.NODE_ENV = nodeEnv;
            const res = responseRecorder();
            await handler({ session: { userId: 'tenant' }, body: { token: 'token', amount: 100 } }, res);
            assert.equal(res.statusCode, 410);
        }
    } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
        if (previousMockFlag === undefined) delete process.env.ENABLE_MOCK_PAYMENTS;
        else process.env.ENABLE_MOCK_PAYMENTS = previousMockFlag;
    }
});

test('eSewa initiation rejects a booking owned by another tenant', async () => {
    const originalFindById = Booking.findById;
    Booking.findById = async () => ({
        tenant: 'booking-owner',
        status: 'pending',
        paymentStatus: 'pending',
        expireAt: new Date(Date.now() + 60_000),
        deposit: 100
    });
    const res = responseRecorder();

    try {
        await esewaController.initiatePayment(
            { body: { bookingId: 'booking-id' }, session: { userId: 'different-tenant' } },
            res
        );
        assert.equal(res.statusCode, 403);
    } finally {
        Booking.findById = originalFindById;
    }
});

test('admin middleware invalidates a banned admin session', async () => {
    const originalFindById = User.findById;
    User.findById = async () => ({ isAdmin: true, banned: true });
    const res = responseRecorder();
    let destroyed = false;
    const completed = new Promise(resolve => {
        const originalStatus = res.status.bind(res);
        res.status = code => {
            originalStatus(code);
            resolve();
            return res;
        };
    });

    try {
        requireAdminAuth({
            session: {
                adminId: 'admin-id',
                destroy(callback) {
                    destroyed = true;
                    callback();
                }
            }
        }, res, () => assert.fail('banned admin session must not continue'));

        await completed;
        assert.equal(destroyed, true);
        assert.equal(res.statusCode, 401);
        assert.equal(res.clearedCookies[0].name, 'admin_sid');
    } finally {
        User.findById = originalFindById;
    }
});
