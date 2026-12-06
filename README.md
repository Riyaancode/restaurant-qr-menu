# QR Menu (React + Vite + Supabase)

Customers scan a QR on the table, order from their phone, and watch a live countdown.
The kitchen sees orders the second they arrive. The owner manages the menu, QR codes, customers and feedback.

## Screens

| Link | Who | What |
|---|---|---|
| `/t/<qr-token>` | Customer | Menu (English / اردو), search, cart, notes, place order |
| `/order/<id>?k=<key>` | Customer | Live status + countdown, call waiter / water / bill, order more, rate the meal |
| `/kitchen` | Kitchen (login) | 3 columns: New, Cooking, Ready. Sound on new order, late orders turn red, +5 min, cancel with reason, waiter/bill calls |
| `/admin` | Owner (login) | Today's numbers, menu editor + "sold out" switch, tables + printable QR codes, customer list (CSV), feedback, pause ordering |

## Setup (10 minutes)

1. Create a free project at supabase.com.
2. SQL Editor: run `supabase/schema.sql`, then `supabase/seed.sql` (demo menu + 6 tables).
3. Authentication > Users > Add user (your email + password).
4. SQL Editor: run the `insert into staff ...` line at the bottom of `seed.sql` with your email.
5. `cp .env.example .env` and paste your Project URL and anon key (Project Settings > API).
6. `npm install` then `npm run dev`.
7. Open `/admin` > Tables & QR > "Open" on any table to act as a customer. Open `/kitchen` in another tab.

Optional: `VITE_GOOGLE_REVIEW_URL=https://g.page/r/...` in `.env` to ask happy customers for a Google review.

Deploy: any static host (Vercel, Netlify). Add the two env vars there and a rewrite of all paths to `/index.html`.

## Gaps in the business model, and how this version handles them

| Problem | What we did |
|---|---|
| Someone edits the price in their browser | Prices are only read from the database inside `place_order`. The phone only sends item id + qty. |
| Double tap or bad network sends the order twice | Each checkout has a unique key. A repeat returns the first order. |
| Item finishes while customer is browsing | Menu updates live. Sold-out items are removed from the cart with a message. Server checks again at order time. |
| QR photo shared online, prank orders from home | New orders sit in "New" until the kitchen taps Accept. Max 3 un-accepted orders per table. Owner can make a new QR (old one dies) or switch a table off. |
| Customer's internet drops | Cart is saved on the phone. Status page retries and refreshes when the screen turns back on. |
| Kitchen wifi drops | Kitchen screen shows "Reconnecting…", re-loads on reconnect and every 30s. |
| Menu price changes later | Each order keeps a copy of name and price at the time of ordering. |
| Many people at one table | Each phone has its own cart. All orders show with the same table number. |
| Customers can see other people's orders/phone numbers | No. Orders are only readable by staff. A customer can only see their own order with a secret link key. |
| Restaurant closing / too busy | "Pause ordering" switch in admin. Customers see a clear message. |
| Kitchen can't make an order | Cancel with a reason. Customer sees the reason on their phone. |
| "How long will it take?" | ETA = slowest dish prep time + extra time when the kitchen is busy. Kitchen can add +5 min. |
| Collecting phone/email legally | Optional fields + a separate "contact me about offers" checkbox. CSV export only includes people who agreed (by default). |
| Fake feedback | Feedback needs a real order (secret key), one per order. |
| Allergies | Allergens are typed by the owner and shown per dish. Nothing is guessed. |
| Urdu readers | Full Urdu UI, right-to-left layout and Nastaliq font. Dish names have an Urdu field. |

## Ideas that help the business (next steps)

1. **Smart review routing** (built): 4–5 stars → Google review link. 1–2 stars → private, manager sees it the same day.
2. **Returning customer recognition**: phone number is saved on the device, so name/phone are pre-filled next visit. Next: "Welcome back, your usual?" one-tap reorder.
3. **Loyalty by phone number**: every 5th visit gets a free drink. No app, no card.
4. **Upsell at the right moment**: "Add a drink?" in the cart, "Dessert?" when the main course is marked Ready.
5. **Happy hours / slow-time deals**: auto discount on quiet hours to fill tables.
6. **Waiter phone view**: Ready orders + table calls pushed to waiters' phones, by floor.
7. **AI menu assistant** (phase 2 in your doc): answers only from the restaurant's menu data.
8. **WhatsApp follow-up**: "Thanks for visiting" + offer next week, only to consented customers.
9. **Payments** (phase 3): pay at table (JazzCash/Easypaisa/card), split bill.
10. **Owner insights**: slowest dishes, busiest hours, items often cancelled.

## Database (supabase/schema.sql)

`restaurants`, `staff`, `dining_tables` (QR token, floor), `categories`, `menu_items` (EN/UR names, price, prep time, tags, allergens, sold-out), `orders`, `order_items`, `service_requests` (waiter / water / bill), `feedback`.
Customers never write to tables directly. They call 5 safe functions: `get_table`, `place_order`, `get_order`, `call_staff`, `submit_feedback`.
Every table has `restaurant_id`, so more restaurants can be added later (SaaS).
