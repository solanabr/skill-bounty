# Email — Resend + React Email

## Installation

```bash
npm install resend react-email @react-email/components
```

## Setup

```ts
// lib/resend.ts
import { Resend } from 'resend';

export const resend = new Resend(process.env.RESEND_API_KEY!);

export const FROM = {
  noreply: 'YourApp <noreply@yourdomain.com>',
  support: 'YourApp Support <support@yourdomain.com>',
};
```

### Domain Verification

1. https://resend.com/domains → Add Domain
2. Add DNS records (MX, DKIM, SPF) to your domain registrar
3. Wait for verification (~5 min)

For testing without a domain, use `onboarding@resend.dev` as sender (goes to verified accounts only).

## Sending Emails

### Simple Send

```ts
import { resend, FROM } from '@/lib/resend';

await resend.emails.send({
  from: FROM.noreply,
  to: userEmail,
  subject: 'Welcome to YourApp',
  html: '<p>Welcome! <a href="https://yourapp.com/dashboard">Get started</a></p>',
});
```

### With React Email Template

```tsx
// emails/welcome.tsx
import {
  Body, Button, Container, Head, Heading, Html,
  Preview, Section, Text,
} from '@react-email/components';

interface WelcomeEmailProps {
  userName: string;
  dashboardUrl: string;
}

export function WelcomeEmail({ userName, dashboardUrl }: WelcomeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Welcome to YourApp — get started now</Preview>
      <Body style={{ backgroundColor: '#000', fontFamily: 'sans-serif' }}>
        <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
          <Heading style={{ color: '#fff' }}>Welcome, {userName}</Heading>
          <Text style={{ color: '#aaa' }}>
            Your account is ready. Start exploring prediction markets.
          </Text>
          <Section style={{ textAlign: 'center', marginTop: '24px' }}>
            <Button
              href={dashboardUrl}
              style={{
                backgroundColor: '#7c3aed',
                color: '#fff',
                padding: '12px 24px',
                borderRadius: '6px',
                textDecoration: 'none',
              }}
            >
              Go to Dashboard
            </Button>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
```

```ts
// Send with React template
import { render } from '@react-email/render';
import { WelcomeEmail } from '@/emails/welcome';

const html = render(WelcomeEmail({ userName: 'Darius', dashboardUrl: 'https://...' }));

await resend.emails.send({
  from: FROM.noreply,
  to: userEmail,
  subject: 'Welcome to YourApp',
  html,
});
```

## Common Email Templates

### Welcome Email (on signup)

```ts
// lib/emails.ts
export async function sendWelcomeEmail(to: string, name: string) {
  const html = render(WelcomeEmail({
    userName: name,
    dashboardUrl: `${process.env.NEXT_PUBLIC_URL}/dashboard`,
  }));

  return resend.emails.send({
    from: FROM.noreply,
    to,
    subject: 'Welcome to YourApp',
    html,
  });
}
```

### Payment Confirmation

```tsx
// emails/payment-confirmation.tsx
export function PaymentConfirmationEmail({
  userName,
  plan,
  amount,
  billingDate,
}: {
  userName: string;
  plan: string;
  amount: string;
  billingDate: string;
}) {
  return (
    <Html>
      <Head />
      <Preview>Your {plan} subscription is active</Preview>
      <Body style={{ backgroundColor: '#000', fontFamily: 'sans-serif' }}>
        <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
          <Heading style={{ color: '#fff' }}>Payment confirmed</Heading>
          <Text style={{ color: '#aaa' }}>Hi {userName},</Text>
          <Text style={{ color: '#aaa' }}>
            Your <strong style={{ color: '#7c3aed' }}>{plan}</strong> subscription is active.
          </Text>
          <Section style={{ backgroundColor: '#111', padding: '16px', borderRadius: '8px' }}>
            <Text style={{ color: '#fff', margin: 0 }}>Amount: {amount}</Text>
            <Text style={{ color: '#aaa', margin: 0 }}>Next billing: {billingDate}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
```

### Payment Failed (Dunning)

```tsx
// emails/payment-failed.tsx
export function PaymentFailedEmail({ userName, retryUrl }: { userName: string; retryUrl: string }) {
  return (
    <Html>
      <Head />
      <Preview>Action required: update your payment method</Preview>
      <Body style={{ backgroundColor: '#000', fontFamily: 'sans-serif' }}>
        <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
          <Heading style={{ color: '#ef4444' }}>Payment failed</Heading>
          <Text style={{ color: '#aaa' }}>Hi {userName},</Text>
          <Text style={{ color: '#aaa' }}>
            We couldn't process your payment. Update your billing details to keep your account active.
          </Text>
          <Button
            href={retryUrl}
            style={{
              backgroundColor: '#ef4444',
              color: '#fff',
              padding: '12px 24px',
              borderRadius: '6px',
            }}
          >
            Update payment method
          </Button>
        </Container>
      </Body>
    </Html>
  );
}
```

### Subscription Cancelled

```tsx
export function CancellationEmail({ userName, endDate }: { userName: string; endDate: string }) {
  return (
    <Html>
      <Head />
      <Preview>Your subscription has been cancelled</Preview>
      <Body style={{ backgroundColor: '#000', fontFamily: 'sans-serif' }}>
        <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
          <Heading style={{ color: '#fff' }}>Subscription cancelled</Heading>
          <Text style={{ color: '#aaa' }}>Hi {userName},</Text>
          <Text style={{ color: '#aaa' }}>
            Your subscription has been cancelled. You'll have access until {endDate}.
          </Text>
          <Text style={{ color: '#aaa' }}>
            Changed your mind? <a href="..." style={{ color: '#7c3aed' }}>Reactivate here</a>.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
```

## Trigger Emails from Webhook

```ts
// app/api/webhooks/lemonsqueezy/route.ts
import { sendWelcomeEmail, sendPaymentConfirmationEmail, sendPaymentFailedEmail } from '@/lib/emails';

switch (event) {
  case 'subscription_created':
    await sendWelcomeEmail(data.user_email, data.user_name);
    break;
  case 'subscription_payment_success':
    await sendPaymentConfirmationEmail(/* ... */);
    break;
  case 'subscription_payment_failed':
    await sendPaymentFailedEmail(/* ... */);
    break;
}
```

## Preview Templates Locally

```bash
npx react-email dev --dir emails --port 3001
# Opens preview at http://localhost:3001
```

## Batch Sending

```ts
// Send to multiple recipients (up to 100 at once)
await resend.batch.send([
  { from: FROM.noreply, to: user1Email, subject: '...', html: '...' },
  { from: FROM.noreply, to: user2Email, subject: '...', html: '...' },
]);
```

## Common Issues

| Issue | Fix |
|-------|-----|
| Emails going to spam | Verify your domain in Resend; add SPF, DKIM, DMARC records |
| `from` address rejected | Must use a verified domain after initial testing |
| `render()` returns undefined | Ensure you're importing from `@react-email/render`, not `react-email` |
| Rate limit exceeded | Free tier: 100 emails/day, 3,000/month. Upgrade or batch carefully |
| Template not loading in email client | Use inline styles only; no external CSS, no `<link>`, no Tailwind |
