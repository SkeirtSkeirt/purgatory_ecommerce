import { loadStripe } from '@stripe/stripe-js';

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY?.trim() || '';

export const isStripeConfigured = Boolean(
  publishableKey && publishableKey.startsWith('pk_test_')
);

export const stripePromise = isStripeConfigured ? loadStripe(publishableKey) : null;

/**
 * Official Stripe Test Mode cards for demo & QA
 */
export const STRIPE_TEST_CARDS = {
  SUCCESS: '4242 4242 4242 4242',
  DECLINED: '4000 0000 0000 9995',
  EXPIRY: '12/34',
  CVC: '123'
};
