-- =========================================================
-- QR Menu: database schema
-- Run this whole file once in Supabase > SQL Editor.
-- Then run seed.sql for demo data.
-- =========================================================
create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'Rs',
  is_open boolean not null default true,      -- owner can pause ordering (closing time, rush)
  created_at timestamptz not null default now()
);

-- Who can use the kitchen / admin screens
create table if not exists staff (
  user_id uuid primary key references auth.users on delete cascade,
  restaurant_id uuid not null references restaurants on delete cascade,
  role text not null default 'owner' check (role in ('owner','kitchen','waiter'))
);

create table if not exists dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  label text not null,                         -- e.g. "12"
  floor int not null default 1,
  qr_token text not null unique default encode(gen_random_bytes(9), 'hex'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  name_en text not null,
  name_ur text,
  sort int not null default 0
);

create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  category_id uuid references categories on delete set null,
  name_en text not null,
  name_ur text,
  desc_en text,
  desc_ur text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  tags text[] not null default '{}',           -- spicy, veg, popular, new
  allergens text[] not null default '{}',      -- nuts, dairy, gluten ... (entered by owner, never guessed)
  prep_minutes int not null default 15 check (prep_minutes between 1 and 180),
  is_available boolean not null default true,  -- "sold out" switch
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity,
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid not null references dining_tables,
  status text not null default 'placed'
    check (status in ('placed','accepted','preparing','ready','served','cancelled')),
  notes text,
  customer_name text,
  phone text,
  email text,
  marketing_consent boolean not null default false,
  total numeric(10,2) not null default 0,
  eta_at timestamptz,
  cancel_reason text,
  client_key text unique,                      -- stops double orders on double tap / bad network
  access_key text not null default encode(gen_random_bytes(12), 'hex'), -- secret for the customer's status link
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_restaurant_status on orders (restaurant_id, status, created_at desc);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  menu_item_id uuid references menu_items on delete set null,
  name text not null,                          -- copied at order time, so later menu edits don't change old orders
  price numeric(10,2) not null,
  qty int not null check (qty between 1 and 20),
  note text
);

create table if not exists service_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid not null references dining_tables,
  kind text not null check (kind in ('waiter','bill','water')),
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now()
);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  order_id uuid unique references orders on delete set null,  -- one feedback per order
  rating int not null check (rating between 1 and 5),
  comment text,
  customer_name text,
  phone text,
  email text,
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Helpers ----------
create or replace function is_staff(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where user_id = auth.uid() and restaurant_id = rid);
$$;

create or replace function touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists orders_touch on orders;
create trigger orders_touch before update on orders for each row execute function touch_updated_at();

-- ---------- Row level security ----------
alter table restaurants enable row level security;
alter table staff enable row level security;
alter table dining_tables enable row level security;
alter table categories enable row level security;
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table service_requests enable row level security;
alter table feedback enable row level security;

-- Public can read the menu. Only staff can change it.
create policy "public read restaurants" on restaurants for select using (true);
create policy "staff update restaurant" on restaurants for update using (is_staff(id));
create policy "staff read self" on staff for select using (user_id = auth.uid());
create policy "public read categories" on categories for select using (true);
create policy "staff write categories" on categories for all using (is_staff(restaurant_id)) with check (is_staff(restaurant_id));
create policy "public read menu" on menu_items for select using (true);
create policy "staff write menu" on menu_items for all using (is_staff(restaurant_id)) with check (is_staff(restaurant_id));

-- Tables, orders, requests, feedback: staff only. Customers go through the functions below.
create policy "staff tables" on dining_tables for all using (is_staff(restaurant_id)) with check (is_staff(restaurant_id));
create policy "staff orders" on orders for all using (is_staff(restaurant_id)) with check (is_staff(restaurant_id));
create policy "staff order items" on order_items for all
  using (exists (select 1 from orders o where o.id = order_id and is_staff(o.restaurant_id)));
create policy "staff requests" on service_requests for all using (is_staff(restaurant_id)) with check (is_staff(restaurant_id));
create policy "staff feedback" on feedback for all using (is_staff(restaurant_id)) with check (is_staff(restaurant_id));

-- ---------- Customer functions (the only way a customer can write) ----------

-- Look up the table from the QR token
create or replace function get_table(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'table_id', t.id, 'label', t.label, 'floor', t.floor,
    'restaurant_id', r.id, 'restaurant', r.name, 'currency', r.currency, 'is_open', r.is_open)
  from dining_tables t join restaurants r on r.id = t.restaurant_id
  where t.qr_token = p_token and t.is_active;
$$;

-- Place an order. Prices are read from the database, never trusted from the phone.
create or replace function place_order(
  p_token text, p_items jsonb, p_notes text default null,
  p_name text default null, p_phone text default null, p_email text default null,
  p_consent boolean default false, p_client_key text default null
) returns json
language plpgsql security definer set search_path = public as $$
declare
  t dining_tables; r restaurants; o orders;
  it jsonb; m menu_items; q int;
  v_total numeric := 0; v_prep int := 0; v_queue int; v_bad text[] := '{}';
begin
  select * into t from dining_tables where qr_token = p_token and is_active;
  if not found then raise exception 'invalid_table'; end if;
  select * into r from restaurants where id = t.restaurant_id;
  if not r.is_open then raise exception 'closed'; end if;

  -- same tap sent twice: return the first order
  if p_client_key is not null then
    select * into o from orders where client_key = p_client_key;
    if found then
      return json_build_object('id', o.id, 'access_key', o.access_key, 'order_no', o.order_no);
    end if;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'too_many_items'; end if;

  -- spam guard: max 3 unconfirmed orders per table
  if (select count(*) from orders where table_id = t.id and status = 'placed') >= 3 then
    raise exception 'too_many_pending';
  end if;

  -- check every item before saving anything
  for it in select * from jsonb_array_elements(p_items) loop
    select * into m from menu_items where id = (it->>'id')::uuid and restaurant_id = r.id;
    if not found or not m.is_available then
      v_bad := v_bad || coalesce(m.name_en, 'unknown item');
    end if;
  end loop;
  if array_length(v_bad, 1) > 0 then
    raise exception 'unavailable:%', array_to_string(v_bad, ', ');
  end if;

  insert into orders (restaurant_id, table_id, notes, customer_name, phone, email, marketing_consent, client_key)
  values (r.id, t.id, left(p_notes, 500), left(p_name, 80), left(p_phone, 20), left(lower(p_email), 120),
          coalesce(p_consent, false), p_client_key)
  returning * into o;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into m from menu_items where id = (it->>'id')::uuid;
    q := greatest(1, least(20, coalesce((it->>'qty')::int, 1)));
    insert into order_items (order_id, menu_item_id, name, price, qty, note)
    values (o.id, m.id, m.name_en, m.price, q, left(it->>'note', 200));
    v_total := v_total + m.price * q;
    v_prep := greatest(v_prep, m.prep_minutes);
  end loop;

  -- ETA = slowest dish + 2 min for every 3 orders already in the kitchen
  select count(*) into v_queue from orders
   where restaurant_id = r.id and status in ('accepted','preparing') and id <> o.id;
  update orders set total = v_total,
         eta_at = now() + make_interval(mins => v_prep + (v_queue / 3) * 2)
   where id = o.id returning * into o;

  return json_build_object('id', o.id, 'access_key', o.access_key, 'order_no', o.order_no);
end $$;

-- Customer reads their own order (needs the secret key from their link)
create or replace function get_order(p_id uuid, p_key text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', o.id, 'order_no', o.order_no, 'status', o.status, 'total', o.total,
    'eta_at', o.eta_at, 'created_at', o.created_at, 'cancel_reason', o.cancel_reason,
    'table', t.label, 'floor', t.floor, 'token', t.qr_token, 'currency', r.currency,
    'has_feedback', exists (select 1 from feedback f where f.order_id = o.id),
    'items', (select coalesce(json_agg(json_build_object('name', i.name, 'qty', i.qty, 'price', i.price, 'note', i.note)), '[]')
              from order_items i where i.order_id = o.id))
  from orders o join dining_tables t on t.id = o.table_id join restaurants r on r.id = o.restaurant_id
  where o.id = p_id and o.access_key = p_key;
$$;

-- Call waiter / ask for bill / water. One open request per kind per table.
create or replace function call_staff(p_token text, p_kind text) returns text
language plpgsql security definer set search_path = public as $$
declare t dining_tables;
begin
  select * into t from dining_tables where qr_token = p_token and is_active;
  if not found then raise exception 'invalid_table'; end if;
  if exists (select 1 from service_requests where table_id = t.id and kind = p_kind and status = 'open') then
    return 'already_open';
  end if;
  insert into service_requests (restaurant_id, table_id, kind) values (t.restaurant_id, t.id, p_kind);
  return 'ok';
end $$;

-- Feedback, tied to a real order so it can't be spammed
create or replace function submit_feedback(
  p_order_id uuid, p_key text, p_rating int, p_comment text default null,
  p_name text default null, p_phone text default null, p_email text default null, p_consent boolean default false
) returns text
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order_id and access_key = p_key;
  if not found then raise exception 'invalid_order'; end if;
  insert into feedback (restaurant_id, order_id, rating, comment, customer_name, phone, email, marketing_consent)
  values (o.restaurant_id, o.id, p_rating, left(p_comment, 1000),
          left(coalesce(p_name, o.customer_name), 80), left(coalesce(p_phone, o.phone), 20),
          left(lower(coalesce(p_email, o.email)), 120), coalesce(p_consent, false) or o.marketing_consent)
  on conflict (order_id) do nothing;
  return 'ok';
end $$;

grant execute on function get_table, place_order, get_order, call_staff, submit_feedback to anon, authenticated;

-- ---------- Realtime ----------
alter publication supabase_realtime add table orders, service_requests, menu_items;
