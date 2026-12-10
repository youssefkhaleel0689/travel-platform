// Stripe.js, loaded once and only on the checkout. The publishable key is public by design (it
// is in the browser bundle); the secret key stays on the backend. It is set in
// frontend/.env.local as NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY (a test-mode pk_test_ key).

import { loadStripe, type Stripe } from "@stripe/stripe-js";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

let stripePromise: Promise<Stripe | null> | null = null;

/** False when the key is missing: the page says payments are not set up instead of failing. */
export function isStripeConfigured(): boolean {
  return PUBLISHABLE_KEY.startsWith("pk_");
}

export function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) stripePromise = loadStripe(PUBLISHABLE_KEY);
  return stripePromise;
}

// The browser tab keeps the id of the payment attempt per booking, so a reload (or Stripe's
// return from a bank page) can ask for that attempt again. It is an id, not a secret: the
// backend only answers it for the account that owns it.
const STORAGE_PREFIX = "checkout.payment.";

export function rememberPayment(bookingId: string, paymentId: string) {
  try {
    sessionStorage.setItem(STORAGE_PREFIX + bookingId, paymentId);
  } catch {
    // Storage refused (private mode): a reload then starts from the booking again.
  }
}

export function rememberedPayment(bookingId: string): string | null {
  try {
    return sessionStorage.getItem(STORAGE_PREFIX + bookingId);
  } catch {
    return null;
  }
}

export function forgetPayment(bookingId: string) {
  try {
    sessionStorage.removeItem(STORAGE_PREFIX + bookingId);
  } catch {
    // Nothing to clean up.
  }
}
