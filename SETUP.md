# Commercial preview setup
1. Create a dedicated Supabase project. Run supabase/schema.sql in SQL Editor. Enable email/password auth and email confirmation.
2. Deploy the instasave Edge Function with JWT gateway verification disabled only because the handler validates every user token itself using Auth /user.
3. Set PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_MODE=sandbox, CHECKOUT_RETURN_URL (your HTTPS checkout result page) in Edge Function secrets. Never put secrets in extension or Git.
4. Copy project URL and public publishable key into extension/config.js. Load extension/ unpacked.
5. Sign up, confirm email, sign in. Test five free photo reservations and a PayPal sandbox purchase. After approving in PayPal, reopen extension and click Confirm PayPal purchase.
6. Before production: add verified PayPal refund/dispute webhooks and account deletion, test concurrent reservations and capture retries, add rate limiting, checkout return page and privacy policy, audit licensing, validate Chrome Web Store policies. Client-side download gating can be modified by a determined user; no DRM claims. Reservations count attempted downloads, not completed files.
No live deployment or payment test has been performed. stable-v4/ contains the preserved downloader behavior without billing.
