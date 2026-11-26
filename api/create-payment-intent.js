/**
 * Vercel Serverless Function: Create a Stripe Test Mode PaymentIntent
 * Requires STRIPE_SECRET_KEY (sk_test_...) in Vercel / .env environment variables.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !secretKey.startsWith('sk_test_')) {
    return res.status(503).json({
      error: 'Stripe Test Mode secret key (STRIPE_SECRET_KEY) is not configured on the server.'
    });
  }

  try {
    const { amount, currency = 'php', customerEmail, orderMeta } = req.body || {};
    const amountInCentavos = Math.round(Number(amount) * 100);

    if (!Number.isFinite(amountInCentavos) || amountInCentavos < 5000) {
      return res.status(400).json({ error: 'Invalid payment amount (minimum PHP 50.00).' });
    }

    const params = new URLSearchParams();
    params.append('amount', String(amountInCentavos));
    params.append('currency', String(currency).toLowerCase());
    params.append('automatic_payment_methods[enabled]', 'true');
    if (customerEmail) params.append('receipt_email', customerEmail);
    if (orderMeta?.customerName) params.append('metadata[customer_name]', orderMeta.customerName);

    const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const data = await stripeRes.json();
    if (!stripeRes.ok) {
      return res.status(stripeRes.status).json({ error: data?.error?.message || 'Stripe API error' });
    }

    return res.status(200).json({
      clientSecret: data.client_secret,
      paymentIntentId: data.id
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
