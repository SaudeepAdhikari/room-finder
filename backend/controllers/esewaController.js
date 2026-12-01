const crypto = require('crypto');
const axios = require('axios');
const Booking = require('../models/Booking');

/**
 * Generate HMAC-SHA256 signature for eSewa Epay V2
 * @param {string} message - Data string to sign
 * @param {string} secret - Secret key provided by eSewa
 * @returns {string} - Base64 encoded signature
 */
const generateSignature = (message, secret) => {
    return crypto.createHmac('sha256', secret).update(message).digest('base64');
};

/**
 * Initiate payment by generating signature and required parameters
 */
exports.initiatePayment = async (req, res) => {
    try {
        const { bookingId } = req.body;
        const booking = await Booking.findById(bookingId);
        let clientUrl = process.env.CLIENT_URL || process.env.REACT_APP_CLIENT_URL || 'http://localhost:3000';

        // Ensure protocol exists
        if (!clientUrl || !clientUrl.includes('://')) {
            console.log('[eSewa] Warning: CLIENT_URL malformed, falling back to localhost:', clientUrl);
            clientUrl = 'http://localhost:3000';
        }

        if (!booking) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        if (String(booking.tenant) !== String(req.session.userId)) {
            return res.status(403).json({ success: false, message: 'Not authorized to pay for this booking' });
        }
        if (booking.status !== 'pending' || booking.paymentStatus !== 'pending') {
            return res.status(400).json({ success: false, message: 'Booking is not awaiting payment' });
        }
        if (!booking.expireAt || new Date() > booking.expireAt) {
            return res.status(400).json({ success: false, message: 'Booking payment window has expired' });
        }

        const amount = Number(booking.deposit);
        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Booking deposit is invalid' });
        }
        const transaction_uuid = `${bookingId}-${Date.now()}`;
        const product_code = process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST';
        const secret = process.env.ESEWA_SECRET_KEY;

        if (!secret) {
            console.error('[eSewa] Critical Error: ESEWA_SECRET_KEY is not defined in environment variables.');
            return res.status(500).json({ success: false, message: 'Internal Server Error: Payment configuration missing.' });
        }

        // Update booking with transaction UUID for later verification
        booking.paymentToken = transaction_uuid;
        await booking.save();

        const formattedAmount = Number(amount).toFixed(1);
        const signatureData = `total_amount=${formattedAmount},transaction_uuid=${transaction_uuid},product_code=${product_code}`;
        const signature = generateSignature(signatureData, secret);

        const paymentData = {
            amount: amount,
            failure_url: `${clientUrl}/payment-failure`,
            product_delivery_charge: "0",
            product_service_charge: "0",
            product_code: product_code,
            signature: signature,
            signed_field_names: "total_amount,transaction_uuid,product_code",
            success_url: `${clientUrl}/payment-success`,
            tax_amount: "0",
            total_amount: formattedAmount,
            transaction_uuid: transaction_uuid,
            // Endpoint for form submission
            esewa_url: process.env.ESEWA_URL || 'https://rc-epay.esewa.com.np/api/epay/main/v2/form'
        };

        res.status(200).json({
            success: true,
            data: paymentData
        });

    } catch (error) {
        console.error('eSewa Initiation Error:', error);
        res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
};

/**
 * Verify payment after redirection from eSewa
 */
exports.verifyPayment = async (req, res) => {
    console.log('[eSewa] Received verification request:', req.body);
    try {
        const { data } = req.body; // Base64 encoded data from eSewa callback

        if (!data) {
            return res.status(400).json({ success: false, message: 'No data received from eSewa' });
        }

        // Decode the data
        const decodedString = Buffer.from(data, 'base64').toString('utf-8');
        const decodedData = JSON.parse(decodedString);
        console.log('[eSewa] Decoded callback data:', decodedData);

        // Required fields: status, signature, transaction_uuid, total_amount, product_code, signed_field_names
        const { status, signature, transaction_uuid, total_amount, product_code, signed_field_names } = decodedData;

        if (status !== 'COMPLETE') {
            console.log('[eSewa] Payment status not COMPLETE:', status);
            return res.status(400).json({ success: false, message: `Payment failed or incomplete. Status: ${status}` });
        }

        // Re-verify signature locally
        // eSewa V2 Success Redirect signature is built from ALL fields listed in signed_field_names
        // We must reconstruct the string in the exact order specified in signed_field_names
        const fieldNames = signed_field_names ? signed_field_names.split(',') : [];
        const requiredSignedFields = ['status', 'transaction_uuid', 'total_amount', 'product_code'];
        if (fieldNames.length === 0 || requiredSignedFields.some(field => !fieldNames.includes(field))) {
            console.log('[eSewa] Error: signed_field_names is missing in callback');
            return res.status(400).json({ success: false, message: 'Invalid callback data: required fields are not signed' });
        }

        const signatureParts = fieldNames.map(fieldName => {
            const value = decodedData[fieldName];
            return `${fieldName}=${value}`;
        });
        const signatureData = signatureParts.join(',');

        console.log('[eSewa] Reconstructed signature data message:', signatureData);
        const secret = process.env.ESEWA_SECRET_KEY;
        if (!secret) {
            console.error('[eSewa] Critical Error: ESEWA_SECRET_KEY is not defined in environment variables.');
            return res.status(500).json({ success: false, message: 'Internal Server Error: Payment configuration missing.' });
        }
        const localSignature = generateSignature(signatureData, secret);

        if (localSignature !== signature) {
            console.warn('[eSewa] Payment callback signature mismatch');
            return res.status(400).json({ success: false, message: 'Verification signature mismatch. Potential security issue.' });
        }

        const transactionMatch = /^([a-f\d]{24})-\d+$/i.exec(transaction_uuid || '');
        if (!transactionMatch) {
            return res.status(400).json({ success: false, message: 'Invalid transaction identifier' });
        }
        const booking = await Booking.findById(transactionMatch[1]);
        if (!booking) {
            return res.status(404).json({ success: false, message: 'Booking record not found' });
        }
        const expectedAmount = Number(booking.deposit);
        if (booking.paymentToken !== transaction_uuid ||
            booking.status !== 'pending' ||
            booking.paymentStatus !== 'pending' ||
            !booking.expireAt ||
            new Date() > booking.expireAt) {
            return res.status(400).json({ success: false, message: 'Booking is not awaiting this payment' });
        }
        if (!Number.isFinite(expectedAmount) ||
            Number(total_amount) !== expectedAmount ||
            product_code !== (process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST')) {
            return res.status(400).json({ success: false, message: 'Payment details do not match the booking' });
        }

        // Verify with eSewa API (Server-to-Server)
        console.log('[eSewa] Verifying transaction:', { transaction_uuid, total_amount, product_code });

        const baseUrl = process.env.ESEWA_VERIFY_URL || 'https://rc-epay.esewa.com.np/api/epay/transaction/status/';
        const glue = baseUrl.includes('?') ? '&' : '?';
        const verificationUrl = `${baseUrl}${glue}product_code=${product_code}&total_amount=${total_amount}&transaction_uuid=${transaction_uuid}`;

        console.log('[eSewa] Calling verification API:', verificationUrl);
        let response;
        try {
            response = await axios.get(verificationUrl);
            console.log('[eSewa] Verification API response:', response.data);
        } catch (axiosError) {
            console.error('[eSewa] eSewa Verification API request failed:', axiosError.message);
            if (axiosError.response) {
                console.error('[eSewa] eSewa Response Status:', axiosError.response.status);
                console.error('[eSewa] eSewa Response Data:', axiosError.response.data);
            }
            return res.status(500).json({
                success: false,
                message: 'eSewa server-to-server verification failed. Please try again later.',
                error: axiosError.message
            });
        }

        if (response.data.status === 'COMPLETE' &&
            (response.data.total_amount === undefined || Number(response.data.total_amount) === expectedAmount) &&
            (response.data.transaction_uuid === undefined || response.data.transaction_uuid === transaction_uuid)) {
            const confirmedBooking = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
                    paymentToken: transaction_uuid,
                    status: 'pending',
                    paymentStatus: 'pending',
                    expireAt: { $gte: new Date() }
                },
                { $set: { paymentStatus: 'paid', status: 'confirmed' } },
                { new: true }
            ).populate('room').populate('tenant').populate('landlord');

            if (confirmedBooking) {
                const booking = confirmedBooking;

                // Create Transaction record
                const Transaction = require('../models/Transaction');
                const transactionId = Transaction.generateTransactionId();

                const transactionRecord = new Transaction({
                    transactionId: transactionId,
                    esewaTransactionUuid: transaction_uuid,
                    booking: booking._id,
                    tenant: booking.tenant._id,
                    landlord: booking.landlord._id,
                    room: booking.room._id,
                    amount: expectedAmount,
                    paymentStatus: 'success',
                    paymentMethod: 'esewa',
                    paymentGatewayResponse: {
                        status: response.data.status,
                        transaction_code: response.data.transaction_code || null,
                        total_amount: response.data.total_amount || total_amount,
                        transaction_uuid: transaction_uuid,
                        product_code: product_code,
                        ref_id: response.data.ref_id || null
                    },
                    transactionDate: new Date(),
                    metadata: {
                        ipAddress: req.ip || req.connection.remoteAddress,
                        userAgent: req.get('user-agent'),
                        additionalInfo: {
                            verificationTimestamp: new Date().toISOString()
                        }
                    }
                });

                await transactionRecord.save();
                console.log('[eSewa] Transaction record created:', transactionId);

                // Create notification for landlord
                try {
                    const Notification = require('../models/Notification');
                    const tenantName = booking.tenant ? `${booking.tenant.firstName || ''} ${booking.tenant.lastName || ''}`.trim() || booking.tenant.email : 'A user';
                    const roomTitle = booking.room ? booking.room.title : 'your room';

                    await Notification.create({
                        recipient: booking.landlord._id,
                        message: `${tenantName} has successfully paid via eSewa. The booking for "${roomTitle}" is confirmed!`,
                        type: 'success',
                        relatedId: booking._id,
                        relatedModel: 'Booking'
                    });
                } catch (notifErr) {
                    console.error('Failed to create eSewa payment notification:', notifErr);
                }

                return res.status(200).json({
                    success: true,
                    message: 'Payment verified and booking confirmed',
                    bookingId: booking._id,
                    transactionId: transactionId
                });
            } else {
                return res.status(409).json({ success: false, message: 'Booking is no longer awaiting payment' });
            }
        } else {
            console.log('[eSewa] Verification API fail response:', response.data);
            return res.status(400).json({ success: false, message: `eSewa remote verification failed: ${response.data.status || 'Unknown status'}` });
        }

    } catch (error) {
        console.error('[eSewa] Verification Critical Error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal Server Error during verification',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};
