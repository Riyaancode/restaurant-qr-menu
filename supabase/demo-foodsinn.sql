-- Demo persona: Foods Inn (Karachi). Replaces the demo menu of the first restaurant.
-- Safe to re-run. Old orders keep their item names and prices (copied at order time).
-- Allergens are left empty on purpose: the owner must enter them, never guess.
do $$
declare rid uuid; c1 uuid; c2 uuid; c3 uuid; c4 uuid; c5 uuid; c6 uuid;
  img text := 'https://assets.indolj.io/upload/';
begin
  select id into rid from restaurants order by created_at limit 1;
  update restaurants set name = 'Foods Inn' where id = rid;

  delete from menu_items where restaurant_id = rid;
  delete from categories where restaurant_id = rid;

  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Starters','اسٹارٹرز',1) returning id into c1;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Burgers & Sandwiches','برگر اور سینڈوچ',2) returning id into c2;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Continental & Chinese','کانٹینینٹل اور چائنیز',3) returning id into c3;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'BBQ & Karahi','باربی کیو اور کڑاہی',4) returning id into c4;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Bread','روٹی',5) returning id into c5;
  insert into categories (restaurant_id, name_en, name_ur, sort) values (rid,'Drinks & Desserts','مشروبات اور میٹھا',6) returning id into c6;

  insert into menu_items (restaurant_id, category_id, name_en, name_ur, desc_en, desc_ur, price, image_url, tags, allergens, prep_minutes, sort) values
    (rid,c1,'Chicken Corn Soup','چکن کارن سوپ','Clear chicken stock with tender chicken and sweet corn.','چکن اسٹاک، چکن کے ٹکڑے اور مکئی۔',495, img||'1749479130-2-JUNE-2025%20(8).JPG','{}','{}',8,1),
    (rid,c1,'Dynamite Prawns','ڈائنامائٹ جھینگے','Five lightly battered prawns in house dynamite sauce.','پانچ جھینگے، خاص ڈائنامائٹ ساس کے ساتھ۔',1095, img||'1767985841-109%20DYNAMITE%20PRAWNS.JPG','{spicy,popular}','{}',12,2),
    (rid,c1,'Korean Chicken','کورین چکن','Crispy chicken glazed in sweet and spicy gochujang.','میٹھی اور تیز کورین ساس میں کرسپی چکن۔',895, img||'1782066634-KOREANCHICKENx2WEB.jpg','{spicy,new}','{}',12,3),
    (rid,c1,'Spicy Juicy Wings','اسپائسی ونگز','Five crispy wings, sweet and tangy, with fries.','پانچ کرسپی ونگز، فرائز کے ساتھ۔',895, img||'1746728736-DSC06566.JPG','{spicy}','{}',12,4),
    (rid,c1,'Fattoush Salad','فتوش سلاد','Crisp lettuce, cucumber, olives and fried crackers.','لیٹس، کھیرا، زیتون اور کرسپی کریکرز۔',695, img||'1767985879-121%20FATTOUSH%20SALAD.JPG','{veg}','{}',6,5),

    (rid,c2,'Crispy Zinger Burger','کرسپی زنگر برگر','Crispy chicken fillet, iceberg and spicy sauce.','کرسپی چکن فلے، لیٹس اور اسپائسی ساس۔',645, img||'1752776788-CRISPY%20ZINGER%20BURGER.JPG','{popular}','{}',12,1),
    (rid,c2,'Classic Beef Burger','کلاسک بیف برگر','Grilled beef patty with melted cheese.','گرلڈ بیف پیٹی اور چیز۔',745, img||'1746824990-202%20CLASSIC%20BEEF%20BURGER%20(2).JPG','{}','{}',14,2),
    (rid,c2,'Jalapeño Burger','ہالاپینو برگر','Crispy chicken, jalapeños and cheese.','کرسپی چکن، ہالاپینو اور چیز۔',995, img||'1746730396-205%20JALAPENO%20BURGER%20(3).JPG','{spicy}','{}',12,3),
    (rid,c2,'Club Sandwich','کلب سینڈوچ','Chicken, egg and cheese, triple-stacked, with fries.','چکن، انڈا اور چیز، فرائز کے ساتھ۔',1195, img||'1749482056-CLUB%202-JUNE-2025%20(3).JPG','{}','{}',12,4),

    (rid,c3,'Chicken Steak','چکن اسٹیک','Two char-grilled fillets with your choice of sauce.','دو گرلڈ چکن فلے، پسند کی ساس کے ساتھ۔',1695, img||'1746730743-DSC08630.JPG','{popular}','{}',22,1),
    (rid,c3,'Beef Steak','بیف اسٹیک','Char-grilled beef fillet with your choice of sauce.','گرلڈ بیف فلے، پسند کی ساس کے ساتھ۔',2595, img||'1746730777-DSC08671.JPG','{}','{}',25,2),
    (rid,c3,'Alfredo Fettuccine','الفریڈو فیٹوچینی','Creamy Alfredo with grilled chicken.','کریمی الفریڈو ساس، گرلڈ چکن کے ساتھ۔',1295, img||'1749404438-DSC09790.JPG','{}','{}',16,3),
    (rid,c3,'Kung Pao Chicken','کنگ پاؤ چکن','Chicken, vegetables and roasted peanuts in a glossy sauce.','چکن، سبزیاں اور بھنی مونگ پھلی۔',795, img||'1746824827-701%20KUNG%20PAO%20CHICKEN.JPG','{spicy}','{}',14,4),
    (rid,c3,'Chicken Fried Rice','چکن فرائیڈ رائس','Wok-fried rice, egg and spring onion.','چاول، انڈا اور ہری پیاز۔',795, img||'1749486093-CHKN%20RICE2-JUNE-2025%20(39).JPG','{}','{}',12,5),

    (rid,c4,'Chicken Karahi','چکن کڑاہی','Tomato, ginger and green chilli, cooked to order.','ٹماٹر، ادرک اور ہری مرچ، تازہ تیار۔',1745, img||'1746736746-1001%20CHICKEN%20KARAHI%20(2).JPG','{spicy,popular}','{}',25,1),
    (rid,c4,'Mutton Karahi','مٹن کڑاہی','Slow-cooked mutton in a rich karahi masala.','مٹن، گاڑھا کڑاہی مصالحہ۔',3145, img||'1746736842-1002%20MUTTON%20KARAHI%20(2).JPG','{spicy}','{}',35,2),
    (rid,c4,'Chicken Makhni Handi','چکن مکھنی ہانڈی','Boneless chicken in a buttery tomato gravy.','مکھن اور ٹماٹر کی گریوی میں بون لیس چکن۔',2095, img||'1752778617-CHICKEN%20MAKHNI%20HANDI.JPG','{}','{}',25,3),
    (rid,c4,'Malai Boti','ملائی بوٹی','Creamy, mildly spiced chicken skewers.','کریمی، ہلکے مصالحے والی چکن بوٹی۔',1150, img||'1749478391-DSC09795.JPG','{popular}','{}',18,4),
    (rid,c4,'Seekh Kabab','سیخ کباب','Minced beef skewers off the coal grill.','کوئلے پر بنے بیف کے سیخ کباب۔',1095, img||'1752787051-2-JUNE-2025%20(30).JPG','{spicy}','{}',18,5),
    (rid,c4,'Chicken Tikka','چکن تکہ','Classic chest piece, char-grilled.','کوئلے پر بنا چکن تکہ۔',695, img||'1746736392-998%20CHICKEN%20TIKKA%20(CHEST).JPG','{spicy}','{}',20,6),

    (rid,c5,'Garlic Naan','گارلک نان','Tandoor naan brushed with garlic butter.','لہسن اور مکھن والا تندوری نان۔',110, img||'1746724738-DSC08879.JPG','{veg}','{}',6,1),
    (rid,c5,'Roghni Naan','روغنی نان','Soft naan with sesame seeds.','تل والا نرم نان۔',110, img||'1752787019-2-JUNE-2025%20(16).JPG','{veg}','{}',6,2),

    (rid,c6,'Mint Lemonade','منٹ لیمونیڈ','Fresh lime and mint, blended with ice.','تازہ لیموں اور پودینہ۔',390, img||'1746722655-DSC08946.JPG','{veg}','{}',4,1),
    (rid,c6,'Oreo Frappe','اوریو فریپے','Thick and creamy, topped with Oreo crumbs.','گاڑھا اور کریمی، اوریو کے ساتھ۔',795, img||'1749407620-DSC09824.0.JPG','{veg}','{}',5,2),
    (rid,c6,'Nutella Brownie Shake','نیوٹیلا براؤنی شیک','Nutella and fudge brownie, blended.','نیوٹیلا اور براؤنی کا شیک۔',745, img||'1746719158-DSC08927.JPG','{veg,new}','{}',5,3),
    (rid,c6,'Kunafa','کنافہ','Warm, crisp and cheese-filled, with syrup.','گرم، کرسپی اور چیز سے بھرا۔',1195, img||'1767985935-1425%20KUNAFA.JPG','{veg,popular}','{}',12,4),
    (rid,c6,'Chocolate Lava Cake','چاکلیٹ لاوا کیک','Molten chocolate centre.','اندر سے پگھلی چاکلیٹ۔',330, img||'1766951508-1406%20CHOCOLATE%20LAVA%20CAKE.JPG','{veg}','{}',8,5),
    (rid,c6,'Doodh Patti Tea','دودھ پتی چائے','Strong milk tea, brewed the Karachi way.','کراچی والی کڑک دودھ پتی۔',280, img||'1767985945-1606%20DOODH%20PATTI%20TEA.JPG','{veg}','{}',5,6);
end $$;
