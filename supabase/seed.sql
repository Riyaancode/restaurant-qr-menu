-- Demo data. Run after schema.sql.
do $$
declare rid uuid; c1 uuid; c2 uuid; c3 uuid; c4 uuid;
begin
  insert into restaurants (name) values ('Demo Restaurant') returning id into rid;

  insert into dining_tables (restaurant_id, label, floor) values
    (rid,'1',1),(rid,'2',1),(rid,'3',1),(rid,'11',2),(rid,'12',2),(rid,'21',3);

  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Starters','اسٹارٹرز',1) returning id into c1;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Mains','مین کورس',2) returning id into c2;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Bread & Rice','روٹی اور چاول',3) returning id into c3;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Drinks','مشروبات',4) returning id into c4;

  insert into menu_items (restaurant_id, category_id, name_en, name_ur, desc_en, desc_ur, price, tags, allergens, prep_minutes, sort) values
    (rid,c1,'Chicken Seekh Kebab','چکن سیخ کباب','4 pieces, mint chutney','4 عدد، پودینے کی چٹنی',690,'{spicy,popular}','{}',15,1),
    (rid,c1,'Loaded Fries','لوڈڈ فرائز','Cheese, jalapeño, garlic mayo','چیز، ہالاپینو، گارلک مایو',550,'{veg}','{dairy,egg}',8,2),
    (rid,c2,'Chicken Karahi (half)','چکن کڑاہی (آدھی)','Tomato, ginger, green chilli','ٹماٹر، ادرک، ہری مرچ',1650,'{spicy,popular}','{}',25,1),
    (rid,c2,'Chilli Garlic Noodles','چلی گارلک نوڈلز','Medium spicy, wok tossed','درمیانی تیز',790,'{spicy}','{gluten,soy}',12,2),
    (rid,c2,'Daal Mash','دال ماش','Butter tarka','مکھن کا تڑکا',650,'{veg}','{dairy}',10,3),
    (rid,c3,'Chicken Biryani','چکن بریانی','Served with raita','رائتہ کے ساتھ',750,'{popular}','{dairy}',10,1),
    (rid,c3,'Garlic Naan','گارلک نان',null,null,120,'{veg}','{gluten,dairy}',6,2),
    (rid,c4,'Mint Lemonade','منٹ لیمونیڈ',null,null,350,'{veg,new}','{}',4,1),
    (rid,c4,'Mango Lassi','مینگو لسی',null,null,420,'{veg}','{dairy}',4,2);
end $$;

-- After you create your login in Supabase > Authentication > Users, run this
-- (put your email) to give yourself access to the kitchen and admin screens:
--
-- insert into staff (user_id, restaurant_id, role)
-- select u.id, (select id from restaurants order by created_at limit 1), 'owner'
-- from auth.users u where u.email = 'you@example.com';
