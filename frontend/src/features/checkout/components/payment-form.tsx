"use client";

// The card form (PAY-01): Stripe's Payment Element, so the card goes straight from the browser
// to Stripe and never reaches our backend. A successful confirmation here only means Stripe
// took the payment: the booking is confirmed by the backend when Stripe's signed webhook
// arrives, and the checkout waits for that.

import { useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { StripeElementLocale } from "@stripe/stripe-js";
import { Loader2Icon, LockIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { getStripe } from "../lib/stripe";

type PaymentFormProps = {
  clientSecret: string;
  amount: string;
  currency: string;
  disabled: boolean;
  /** Stripe accepted the payment (succeeded or still processing). */
  onSubmitted: () => void;
  /** Stripe refused it: the card was declined, or the details are incomplete. */
  onDeclined: (message: string | null, kind: "card" | "input") => void;
};

export function PaymentForm(props: PaymentFormProps) {
  const locale = useLocale();
  const { resolvedTheme } = useTheme();
  return (
    <Elements
      stripe={getStripe()}
      options={{
        clientSecret: props.clientSecret,
        // en, ar and de are all Stripe locales: its own labels and messages follow the site.
        locale: locale as StripeElementLocale,
        appearance: {
          theme: resolvedTheme === "dark" ? "night" : "stripe",
          variables: { borderRadius: "8px" },
        },
      }}
    >
      <CardForm {...props} />
    </Elements>
  );
}

function CardForm({ amount, currency, disabled, onSubmitted, onDeclined }: PaymentFormProps) {
  const t = useTranslations("Checkout.payment");
  const locale = useLocale();
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || pending) return;
    setPending(true);
    try {
      const result = await stripe.confirmPayment({
        elements,
        // Only payment methods that need a bank page leave this one; cards stay here.
        redirect: "if_required",
        confirmParams: { return_url: window.location.href },
      });
      if (result.error) {
        const kind = result.error.type === "validation_error" ? "input" : "card";
        onDeclined(result.error.message ?? null, kind);
        return;
      }
      const status = result.paymentIntent?.status;
      if (status === "succeeded" || status === "processing" || status === "requires_capture") {
        onSubmitted();
      } else {
        onDeclined(null, "card");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" aria-busy={pending}>
      <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs" }} />
      {!ready ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
          {t("loadingForm")}
        </p>
      ) : null}
      <Button type="submit" variant="brand" size="lg" disabled={!stripe || !ready || pending || disabled}>
        {pending ? (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        ) : (
          <LockIcon data-icon="inline-start" />
        )}
        {t.rich("pay", {
          amount: formatPrice(amount, currency, locale),
          mono: (chunks) => (
            <span dir="ltr" className="font-mono">
              {chunks}
            </span>
          ),
        })}
      </Button>
      <p className="text-xs text-muted-foreground">{t("secureNote")}</p>
      <p className="text-xs text-muted-foreground">
        {t.rich("testNote", {
          card: (chunks) => (
            <span dir="ltr" className="font-mono">
              {chunks}
            </span>
          ),
        })}
      </p>
    </form>
  );
}
