import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function stripeDevMiddleware(secretKey) {
  return {
    name: 'stripe-dev-payment-intent',
    configureServer(server) {
      server.middlewares.use('/api/create-payment-intent', (req, res, next) => {
        if (req.method !== 'POST') return next();
        if (!secretKey || !secretKey.startsWith('sk_test_')) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'STRIPE_SECRET_KEY (sk_test_...) is missing in .env' }));
          return;
        }

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
          try {
            const { amount, currency = 'php', customerEmail, orderMeta } = JSON.parse(body || '{}');
            const amountInCentavos = Math.round(Number(amount) * 100);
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
            res.statusCode = stripeRes.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(stripeRes.ok
              ? { clientSecret: data.client_secret, paymentIntentId: data.id }
              : { error: data?.error?.message || 'Stripe API error' }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message }));
          }
        });
      });

      server.middlewares.use('/api/refund-payment-intent', (req, res, next) => {
        if (req.method !== 'POST') return next();
        if (!secretKey || !secretKey.startsWith('sk_test_')) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'STRIPE_SECRET_KEY (sk_test_...) is missing in .env' }));
          return;
        }

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
          try {
            const { paymentIntentId } = JSON.parse(body || '{}');
            if (!paymentIntentId) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Missing paymentIntentId' }));
              return;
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
            res.statusCode = stripeRes.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(stripeRes.ok
              ? { refundId: data.id, status: data.status }
              : { error: data?.error?.message || 'Stripe refund API error' }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message }));
          }
        });
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), stripeDevMiddleware(env.STRIPE_SECRET_KEY)],
    server: {
      port: 3000,
      proxy: {
        '/api/resend': {
          target: 'https://api.resend.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/resend/, ''),
          secure: true
        }
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts'],
            excel: ['write-excel-file/browser'],
            icons: ['@phosphor-icons/react']
          }
        }
      }
    }
  };
})
