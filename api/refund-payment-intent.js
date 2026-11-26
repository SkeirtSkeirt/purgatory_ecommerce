/**
 * Vercel Serverless Function: Refund a Stripe Test Mode PaymentIntent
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
    const { paymentIntentId } = req.body || {};
    if (!paymentIntentId) {
      return res.status(400).json({ error: 'Missing paymentIntentId.' });
    }

    const params = new URLSearchParams();
    params.append('payment_intent', paymentIntentId);

    const stripeRes = await fetch('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const data = await stripeRes.json();
    if (!stripeRes.ok) {
      return res.status(stripeRes.status).json({ error: data?.error?.message || 'Stripe refund API error' });
    }

    return res.status(200).json({
      refundId: data.id,
      status: data.status
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
