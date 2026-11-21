(function(root){'use strict';const pairs=String.raw`
Overview|सारांश
Buy / renew online|ऑनलाइन खरीदें / नवीनीकरण करें
Resume a bill or delete a saved bill.|बिल दोबारा खोलें या सहेजा हुआ बिल हटाएँ।
Delete held bill|रोका हुआ बिल हटाएँ
Remove this saved bill from Held bills?|इस सहेजे हुए बिल को रोके हुए बिलों से हटाएँ?
Held bill not found.|रोका हुआ बिल नहीं मिला।
Held bill deleted.|रोका हुआ बिल हटा दिया गया।
Online licence website (HTTPS)|ऑनलाइन लाइसेंस की वेबसाइट (HTTPS)
Pre-fill bill amount in UPI QR|UPI क्यूआर में बिल की रकम पहले से भरें
When enabled, the QR includes the amount due at billing, or the bill total for fully paid bills.|चालू होने पर क्यूआर में बिल बनाते समय बची रकम होगी, या पूरा भुगतान हो तो बिल का कुल मूल्य होगा।
Point of sale|बिक्री एवं बिलिंग
Products & stock|उत्पाद एवं स्टॉक
Purchases|खरीद
Vendors|सप्लायर
Customers|ग्राहक
Returns|वापसी
Reports & registers|रिपोर्ट एवं रजिस्टर
Cash & closing|नकदी एवं काउंटर बंद करना
Store settings|दुकान की सेटिंग्स
Your pharmacy, in focus|आपकी दुकान का पूरा हिसाब
A clear view of your medical store.|अपनी मेडिकल दुकान की स्थिति एक नज़र में देखें।
Batch-aware billing. Expiry checked. Stock updated together.|बैच के अनुसार बिलिंग, एक्सपायरी की जाँच और साथ में स्टॉक अपडेट।
Medicines, retail products, pack units, batches and expiry.|दवाइयाँ, अन्य उत्पाद, पैक की इकाइयाँ, बैच और एक्सपायरी।
Receive stock and track supplier invoices.|माल प्राप्त करें और सप्लायर के बिल का हिसाब रखें।
Your suppliers, payments and outstanding balances.|अपने सप्लायर, भुगतान और बकाया का हिसाब रखें।
Customer records, credit sales and collections.|ग्राहकों की जानकारी, उधार बिक्री और वसूली।
Traceable returns against original invoices.|मूल बिल के आधार पर सामान की वापसी।
Sales, margins, stock and prescription records.|बिक्री, मुनाफ़ा, स्टॉक और डॉक्टर की पर्चियों का हिसाब।
Record expenses and reconcile your counter.|खर्च दर्ज करें और काउंटर की नकदी मिलाएँ।
Store identity, staff access and data recovery.|दुकान की जानकारी, कर्मचारियों की पहुँच और डेटा की बहाली।
Pharma One · Offline desktop workspace|Pharma One · ऑफ़लाइन डेस्कटॉप कार्यक्षेत्र
INDIA EDITION · OFFLINE FIRST|भारतीय संस्करण · ऑफ़लाइन सुविधा
Sign in|लॉगिन करें
Sign out|लॉगआउट करें
Welcome back.|आपका स्वागत है।
Sign in to your medical store.|अपनी मेडिकल दुकान के खाते में लॉगिन करें।
Make it your store.|अपनी दुकान का खाता बनाएँ।
Create your owner account. No default password.|अपना मालिक खाता बनाएँ। पहले से कोई पासवर्ड नहीं रखा गया है।
Create store|दुकान का खाता बनाएँ
Owner name|मालिक का नाम
Username|उपयोगकर्ता नाम
Password|पासवर्ड
Current password|वर्तमान पासवर्ड
New password|नया पासवर्ड
New password (leave blank to keep)|नया पासवर्ड (बदलना न हो तो खाली छोड़ें)
Show password|पासवर्ड दिखाएँ
Hide password|पासवर्ड छिपाएँ
Your data stays on this computer.|आपका डेटा इसी कंप्यूटर में सुरक्षित रहता है।
Use at least 12 characters. Keep this password safe.|कम से कम 12 अक्षरों का पासवर्ड रखें और उसे सुरक्षित रखें।
Use at least 12 characters. Changing your password signs out your current sessions.|कम से कम 12 अक्षरों का पासवर्ड रखें। बदलने पर वर्तमान लॉगिन सत्र बंद हो जाएँगे।
Change password|पासवर्ड बदलें
Change your password|अपना पासवर्ड बदलें
Password changed. Sign in again.|पासवर्ड बदल गया है। दोबारा लॉगिन करें।
Incorrect username or password|उपयोगकर्ता नाम या पासवर्ड गलत है
Please sign in|कृपया लॉगिन करें
Unable to connect|कनेक्शन नहीं हो पाया
Retry|फिर कोशिश करें
Request failed|अनुरोध पूरा नहीं हुआ
Processing…|कार्य जारी है…
Loading store…|दुकान का डेटा लोड हो रहा है…
Saving your changes…|आपके बदलाव सहेजे जा रहे हैं…
Saved successfully.|जानकारी सहेज दी गई है।
Please wait. Your operation is in progress.|कृपया प्रतीक्षा करें। आपका कार्य जारी है।
Main navigation|मुख्य मेनू
Hide menu icons|मेनू के आइकन छिपाएँ
Show menu icons|मेनू के आइकन दिखाएँ
Skip to content|मुख्य सामग्री पर जाएँ
Page sections|पेज के भाग
New sale|नई बिक्री
Go to billing|बिलिंग खोलें
Find a product|उत्पाद खोजें
Product category|उत्पाद की श्रेणी
All categories|सभी श्रेणियाँ
Search or scan barcode|खोजें या बारकोड स्कैन करें
FEFO allocation|पहले एक्सपायर होने वाला बैच पहले
Scan barcode + Enter to add; scan again to increase quantity. Prices follow the earliest unexpired batch.|बारकोड स्कैन करके Enter दबाएँ। दोबारा स्कैन करने पर मात्रा बढ़ेगी। पहले एक्सपायर होने वाले वैध बैच की कीमत लगेगी।
Current bill|वर्तमान बिल
Product / rate / amount|उत्पाद / कीमत / राशि
Qty|मात्रा
Quantity|मात्रा
Unit|इकाई
Units|इकाइयाँ
Disc %|छूट %
Discount %|छूट %
Estimated total|अनुमानित कुल राशि
MRP includes tax. Final tax, batches and rounding are calculated on checkout.|एमआरपी में कर शामिल है। बिल बनाते समय अंतिम कर, बैच और पूर्णांकन की गणना होगी।
Hold bill|बिल रोककर रखें
Held bills|रोके हुए बिल
Checkout|भुगतान एवं बिल
Keyboard shortcuts|कीबोर्ड शॉर्टकट
Full-screen billing|पूरी स्क्रीन पर बिलिंग
Exit full screen|पूरी स्क्रीन से बाहर आएँ
Press Esc to exit|बाहर आने के लिए Esc दबाएँ
Ready for your next customer|अगले ग्राहक के लिए तैयार
Choose a product to begin.|शुरू करने के लिए उत्पाद चुनें।
No products found|कोई उत्पाद नहीं मिला
Add products and receive stock through Purchases.|उत्पाद जोड़ें और खरीद के माध्यम से उनका स्टॉक प्राप्त करें।
No image|चित्र उपलब्ध नहीं
No image selected|कोई चित्र नहीं चुना गया
No stock rate|स्टॉक की कीमत उपलब्ध नहीं
Out of stock|स्टॉक समाप्त
Out of stock · unavailable|स्टॉक समाप्त · उपलब्ध नहीं
Low stock|कम स्टॉक
Expired|एक्सपायरी समाप्त
Expired · blocked|एक्सपायरी समाप्त · बिक्री पर रोक
Expiry: Not applicable|एक्सपायरी: लागू नहीं
Expiry|एक्सपायरी
Available|उपलब्ध
Available stock|उपलब्ध स्टॉक
Insufficient stock|पर्याप्त स्टॉक नहीं है
Add products to the bill first.|पहले बिल में उत्पाद जोड़ें।
Cart is empty.|बिल में कोई उत्पाद नहीं है।
Medicine is inactive or unavailable.|यह दवा निष्क्रिय है या उपलब्ध नहीं है।
Barcode not found for an active medicine. Check Medicines & batches.|इस बारकोड का कोई सक्रिय उत्पाद नहीं मिला। उत्पाद एवं स्टॉक में जाँचें।
Barcode matches multiple medicines. Select the correct medicine by name.|इस बारकोड के कई उत्पाद हैं। नाम से सही उत्पाद चुनें।
Schedule X dispensing is not enabled.|शेड्यूल X दवाओं की बिक्री चालू नहीं है।
Complete sale|बिक्री पूरी करें
Find a customer or enter a new walk-in customer. Save bill to open the print preview.|ग्राहक खोजें या नए ग्राहक की जानकारी भरें। बिल सहेजने पर प्रिंट का पूर्वावलोकन खुलेगा।
Amount payable|देय राशि
Includes tax · final stock and rounding checked on save|कर शामिल है · सहेजते समय अंतिम स्टॉक और पूर्णांकन की जाँच होगी
Search customer by name or mobile|नाम या मोबाइल नंबर से ग्राहक खोजें
Type customer name or mobile number|ग्राहक का नाम या मोबाइल नंबर लिखें
New walk-in customer · name and mobile required|नया ग्राहक · नाम और मोबाइल नंबर आवश्यक
Customer name|ग्राहक का नाम
Mobile number|मोबाइल नंबर
Customer mobile numbers are required and must be unique.|ग्राहक का मोबाइल नंबर आवश्यक है और पहले से दर्ज नहीं होना चाहिए।
Payment method|भुगतान का तरीका
Payment reference|भुगतान का संदर्भ नंबर
Payment reference (optional)|भुगतान का संदर्भ नंबर (वैकल्पिक)
Payment reference:|भुगतान संदर्भ:
Payment mode:|भुगतान का तरीका:
No payment required|भुगतान आवश्यक नहीं
Place of supply|आपूर्ति का स्थान
State code|राज्य का कोड
Save bill & open print|बिल सहेजें और प्रिंट खोलें
No mobile|मोबाइल उपलब्ध नहीं
No mobile number|मोबाइल नंबर उपलब्ध नहीं
Walk-in|सामान्य ग्राहक
Walk-in customer|सामान्य ग्राहक
Hold bill|बिल रोककर रखें
Held bills reserve no stock. Stock is verified at checkout.|रोके हुए बिल के लिए स्टॉक आरक्षित नहीं होता। बिल बनाते समय स्टॉक की जाँच होगी।
Customer / hold name|ग्राहक / रोके हुए बिल का नाम
Hold or clear the current bill before resuming another.|दूसरा बिल खोलने से पहले वर्तमान बिल रोककर रखें या खाली करें।
Resume a bill to continue checkout.|बिल आगे बनाने के लिए उसे दोबारा खोलें।
Resume|फिर शुरू करें
Cancel|रद्द करें
Close|बंद करें
Save|सहेजें
Edit|बदलें
Remove|हटाएँ
Delete|हटाएँ
Disable|निष्क्रिय करें
Disabled|निष्क्रिय
Reset|रीसेट करें
Saved|सहेजा गया
Name|नाम
Date|तारीख
Time|समय
Date & time (IST)|तारीख एवं समय (भारतीय समय)
Date / bill|तारीख / बिल
Time (IST)|समय (भारतीय समय)
Time unavailable|समय उपलब्ध नहीं
Time zone: IST|समय क्षेत्र: भारतीय मानक समय
Recorded time IST|दर्ज करने का समय: भारतीय मानक समय
Amount|राशि
Amount ₹|राशि ₹
Amount paid ₹|भुगतान की गई राशि ₹
Amount in words:|राशि शब्दों में:
Total|कुल
Total INR|कुल राशि ₹
Taxable|कर योग्य
Taxable INR|कर योग्य राशि ₹
Taxable value|कर योग्य मूल्य
CGST|केंद्रीय जीएसटी
SGST|राज्य जीएसटी
IGST|एकीकृत जीएसटी
CGST / SGST / IGST|केंद्रीय / राज्य / एकीकृत जीएसटी
CGST INR|केंद्रीय जीएसटी ₹
SGST INR|राज्य जीएसटी ₹
IGST INR|एकीकृत जीएसटी ₹
Round off|पूर्णांकन
Round off INR|पूर्णांकन ₹
Bill total|बिल की कुल राशि
Paid|भुगतान किया गया
Credit|उधार
Credit / udhaar|उधार
Credit / unpaid|उधार / भुगतान बाकी
Cash|नकद
UPI|यूपीआई
Card|कार्ड
Bank|बैंक
Method|तरीका
Mode|तरीका
Payment|भुगतान
Payments|भुगतान
Payment / credit|भुगतान / उधार
Payment at billing|बिल बनाते समय भुगतान
Payment mode|भुगतान का तरीका
Payment mode at billing|बिल बनाते समय भुगतान का तरीका
Mode / reference|तरीका / संदर्भ
All modes|सभी तरीके
Fully paid|पूरा भुगतान
Partly paid|आंशिक भुगतान
Unpaid / credit|भुगतान बाकी / उधार
Paid / credit|भुगतान / उधार
At billing|बिल बनाते समय
Paid at billing|बिल बनाते समय भुगतान
Credit at billing|बिल बनाते समय उधार
Udhaar at billing|बिल बनाते समय उधार
Credit amount|उधार की राशि
Credit value|उधार का मूल्य
Customer / mobile|ग्राहक / मोबाइल
Customer|ग्राहक
Vendor|सप्लायर
Phone|फोन
Mobile|मोबाइल
Address|पता
Contact|संपर्क
Opening|प्रारंभिक
Opening outstanding ₹|प्रारंभिक बकाया ₹
Outstanding|बकाया
Balance|शेष राशि
Balance due|बकाया राशि
Settled|हिसाब पूरा
Return credit|वापसी की जमा राशि
All accounts|सभी खाते
Across all accounts|सभी खातों का कुल
Ledger|खाता-बही
Customer ledger|ग्राहक की खाता-बही
Customer outstanding|ग्राहक का बकाया
Supplier outstanding|सप्लायर का बकाया
Record payment|भुगतान दर्ज करें
Collection from customer.|ग्राहक से भुगतान की वसूली।
Payment to supplier.|सप्लायर को भुगतान।
This account has no outstanding balance.|इस खाते में कोई बकाया नहीं है।
This settles a return credit / refund.|इससे वापसी की जमा राशि / रिफंड का हिसाब पूरा होगा।
Contact details can be updated. Opening balances remain fixed after creation.|संपर्क जानकारी बदली जा सकती है। खाता बनाने के बाद प्रारंभिक बकाया नहीं बदलता।
Add customer|ग्राहक जोड़ें
Edit customer|ग्राहक की जानकारी बदलें
Save customer|ग्राहक सहेजें
Add vendor|सप्लायर जोड़ें
Edit vendor|सप्लायर की जानकारी बदलें
Save vendor|सप्लायर सहेजें
All bills|सभी बिल
All cashiers|सभी कैशियर
All vendors|सभी सप्लायर
All stock|सभी स्टॉक
All products|सभी उत्पाद
All manufacturers|सभी निर्माता
All dates|सभी तारीखें
All schedules|सभी शेड्यूल
All expiry dates|सभी एक्सपायरी तारीखें
All returns|सभी वापसी
All entries|सभी प्रविष्टियाँ
In stock|स्टॉक उपलब्ध
Unexpired|वैध एक्सपायरी
Next 30 days|अगले 30 दिन
Next 90 days|अगले 90 दिन
Product|उत्पाद
Products|उत्पाद
Product name|उत्पाद का नाम
Product type|उत्पाद का प्रकार
Product status|उत्पाद की स्थिति
Product catalogue|उत्पाद सूची
Product / brand name|उत्पाद / ब्रांड का नाम
Product / lot|उत्पाद / लॉट
Product / HSN|उत्पाद / एचएसएन
Medicine|दवा
Medicines|दवाइयाँ
Retail products|अन्य बिक्री के उत्पाद
Retail / general product|अन्य / सामान्य उत्पाद
Category|श्रेणी
Categories|श्रेणियाँ
Other|अन्य
Personal care|व्यक्तिगत देखभाल
Baby care|शिशु देखभाल
Nutrition & supplements|पोषण एवं सप्लीमेंट
Medical devices|चिकित्सा उपकरण
First aid|प्राथमिक उपचार
Hygiene & wellness|स्वच्छता एवं स्वास्थ्य
Manufacturer|निर्माता
Manufacturer / brand|निर्माता / ब्रांड
Brand|ब्रांड
Brands & manufacturers|ब्रांड एवं निर्माता
Rack|रैक
Rack / shelf|रैक / शेल्फ
Racks & shelves|रैक एवं शेल्फ
Stock|स्टॉक
Stock quantity|स्टॉक की मात्रा
Stock units|स्टॉक की इकाइयाँ
Batch|बैच
Batch number|बैच नंबर
Batch / expiry|बैच / एक्सपायरी
Batch stock|बैच का स्टॉक
Lot / expiry|लॉट / एक्सपायरी
Lot / batch (optional)|लॉट / बैच (वैकल्पिक)
Expiry from|एक्सपायरी की शुरुआती तारीख
Expiry to|एक्सपायरी की अंतिम तारीख
Expiry month|एक्सपायरी का महीना
Expiry month (optional)|एक्सपायरी का महीना (वैकल्पिक)
Expiry tracking|एक्सपायरी का हिसाब
No expiry|एक्सपायरी नहीं
No expiry date|एक्सपायरी तारीख नहीं
Required|आवश्यक
Not applicable|लागू नहीं
Not recorded|दर्ज नहीं है
Unassigned|चुना नहीं गया
Active|सक्रिय
Inactive|निष्क्रिय
Active product|सक्रिय उत्पाद
Active products|सक्रिय उत्पाद
Active · available for new products|सक्रिय · नए उत्पादों के लिए उपलब्ध
Add product|उत्पाद जोड़ें
Edit product|उत्पाद बदलें
Save product|उत्पाद सहेजें
Salt / composition|सॉल्ट / संरचना
Strength|दवा की शक्ति
Barcode (preserves leading zeros)|बारकोड (शुरुआती शून्य भी सुरक्षित रहेंगे)
Base selling unit|बिक्री की मूल इकाई
Pack name|पैक का नाम
Outer pack name|बाहरी पैक का नाम
Base units per pack|एक पैक में मूल इकाइयाँ
Packs per outer pack|एक बाहरी पैक में छोटे पैक
Minimum stock (base units)|न्यूनतम स्टॉक (मूल इकाइयाँ)
Prescription schedule|पर्ची का शेड्यूल
Schedule|शेड्यूल
After stock receipt, product type, base unit, expiry tracking and pack conversion are locked to preserve existing stock and invoices.|स्टॉक प्राप्त होने के बाद पुराने स्टॉक और बिल की सुरक्षा के लिए उत्पाद का प्रकार, मूल इकाई, एक्सपायरी और पैक का अनुपात नहीं बदले जा सकते।
Add medicines or retail products. Stock and batch prices are received separately through Purchases. Set GST/HSN for the specific product.|दवाइयाँ या अन्य उत्पाद जोड़ें। स्टॉक और बैच की कीमतें खरीद में अलग दर्ज करें। हर उत्पाद का जीएसटी / एचएसएन सही भरें।
Create and organize the options used by your products.|उत्पादों में इस्तेमाल होने वाले विकल्प बनाएँ और व्यवस्थित करें।
Selling unit names; pack conversions stay on each product. Renaming never changes stock quantities.|बिक्री की इकाइयों के नाम। पैक का अनुपात हर उत्पाद पर रहता है। नाम बदलने से स्टॉक की मात्रा नहीं बदलती।
Delete unused|बिना इस्तेमाल की प्रविष्टि हटाएँ
Delete unused entry|बिना इस्तेमाल की प्रविष्टि हटाएँ
Add entry|प्रविष्टि जोड़ें
Edit entry|प्रविष्टि बदलें
Save entry|प्रविष्टि सहेजें
Receive purchase|खरीद का माल प्राप्त करें
New purchase|नई खरीद
Supplier invoice|सप्लायर का बिल
Supplier invoice number|सप्लायर का बिल नंबर
Invoice date|बिल की तारीख
Purchase unit|खरीद की इकाई
Paid quantity|खरीदी गई मात्रा
Free quantity|मुफ़्त प्राप्त मात्रा
Rate before GST ₹ / selected unit|जीएसटी से पहले कीमत ₹ / चुनी गई इकाई
MRP including GST ₹ / selected unit|जीएसटी सहित एमआरपी ₹ / चुनी गई इकाई
MRP / base unit|एमआरपी / मूल इकाई
MRP/unit|एमआरपी / इकाई
Cost / base unit|लागत / मूल इकाई
Cost|लागत
Save purchase & receive stock|खरीद सहेजें और स्टॉक प्राप्त करें
Add item|उत्पाद जोड़ें
Add at least one vendor and product first.|पहले कम से कम एक सप्लायर और उत्पाद जोड़ें।
Enter rates and MRP per selected purchase unit. Expiry month remains valid through the last day of that month.|चुनी गई खरीद इकाई के अनुसार कीमत और एमआरपी भरें। एक्सपायरी वाले महीने के अंतिम दिन तक उत्पाद वैध रहता है।
Purchase rate is before GST; MRP includes GST. Payment filters show the amount recorded against the invoice at billing.|खरीद की कीमत जीएसटी से पहले की है; एमआरपी में जीएसटी शामिल है। भुगतान फ़िल्टर बिल बनाते समय दर्ज राशि दिखाते हैं।
Purchase / supplier bill|खरीद / सप्लायर का बिल
Purchase / supplier invoice, vendor name or mobile|खरीद / सप्लायर का बिल, नाम या मोबाइल
Create return|वापसी दर्ज करें
Create return note|वापसी का नोट बनाएँ
Return type|वापसी का प्रकार
Customer sales return|ग्राहक द्वारा बिक्री की वापसी
Supplier purchase return|सप्लायर को खरीद की वापसी
Original invoice|मूल बिल
Original invoice · search & select|मूल बिल · खोजकर चुनें
Invoice number, customer name or mobile|बिल नंबर, ग्राहक का नाम या मोबाइल
Reason|कारण
Restock sale return after inspection|जाँच के बाद लौटाया गया माल स्टॉक में जोड़ें
Return base units|लौटाई जाने वाली मूल इकाइयाँ
Remaining returnable|अभी लौटाई जा सकने वाली मात्रा
Choose an invoice before entering return quantities.|वापसी की मात्रा भरने से पहले मूल बिल चुनें।
No matching invoice found.|मिलता-जुलता कोई बिल नहीं मिला।
Matching invoices|मिलते-जुलते बिल
Searching invoices…|बिल खोजे जा रहे हैं…
Return credits reference original invoices. Use the party ledger to settle outstanding credits.|वापसी की जमा राशि मूल बिल से जुड़ी है। बकाया का हिसाब संबंधित खाता-बही में पूरा करें।
Sales returns|बिक्री की वापसी
Purchase returns|खरीद की वापसी
Return note|वापसी का नोट
Return note not found.|वापसी का नोट नहीं मिला।
Total credit|कुल जमा राशि
Return print format|वापसी नोट का प्रिंट आकार
A4 return note|ए4 वापसी नोट
Walk-in refund mode|सामान्य ग्राहक को रिफंड का तरीका
SALES RETURN / CREDIT NOTE|बिक्री वापसी / जमा नोट
PURCHASE RETURN / DEBIT NOTE|खरीद वापसी / नामे नोट
Sales history|बिक्री का इतिहास
Sales register|बिक्री रजिस्टर
Sales & payments|बिक्री एवं भुगतान
Sales, payments & udhaar report|बिक्री, भुगतान एवं उधार की रिपोर्ट
SALES, PAYMENTS & UDHAAR REPORT|बिक्री, भुगतान एवं उधार की रिपोर्ट
SUMMARY|सारांश
DAILY|दैनिक
DETAILS|विवरण
All-time store totals|दुकान का अब तक का कुल हिसाब
Store totals|दुकान का कुल हिसाब
Gross sales|कुल बिक्री
Net sales|शुद्ध बिक्री
Gross margin|सकल मुनाफ़ा
Stock at cost|लागत के आधार पर स्टॉक
Expenses|खर्च
Excludes tax; before expenses / stock write-offs|कर, खर्च और स्टॉक हानि से पहले का मुनाफ़ा
Gross invoices less return credits|कुल बिल में से वापसी की जमा राशि घटाकर
Gross invoices less return credits in period|इस अवधि के कुल बिल में से वापसी की जमा राशि घटाकर
Includes expired stock until returned|वापस किए जाने तक एक्सपायर स्टॉक भी शामिल
Recorded operating expenses|दर्ज किए गए संचालन खर्च
Recorded expenses:|दर्ज किए गए खर्च:
Recent sales|हाल की बिक्री
Recent expenses|हाल के खर्च
Recent counter closing records|हाल में बंद किए गए काउंटर का हिसाब
Last 7 days · gross sales|पिछले 7 दिन · कुल बिक्री
Today's sales|आज की बिक्री
Stock needs attention|स्टॉक पर ध्यान दें
Stock is looking healthy|स्टॉक पर्याप्त है
Alerts appear when stock runs low or expires.|स्टॉक कम होने या एक्सपायर होने पर सूचना दिखाई देगी।
Expiring in 90 days|90 दिनों में एक्सपायर होने वाले
At or below reorder level|दोबारा खरीदने की सीमा तक या उससे कम
Store activity|दुकान की गतिविधियाँ
Audit trail|बदलावों का रिकॉर्ड
Action|कार्य
Record|रिकॉर्ड
Records|रिकॉर्ड
User|उपयोगकर्ता
Status|स्थिति
Description|विवरण
Details|विवरण
Today|आज
This month|इस महीने
From|से
From date|शुरुआती तारीख
To date|अंतिम तारीख
Report from|रिपोर्ट की शुरुआती तारीख
Report to|रिपोर्ट की अंतिम तारीख
Report cashier|रिपोर्ट का कैशियर
Report from date must be before or equal to Report to date.|शुरुआती तारीख अंतिम तारीख से बाद की नहीं हो सकती।
Correct the report date range first.|पहले रिपोर्ट की तारीखें ठीक करें।
Amounts in INR · timestamps in IST|राशि भारतीय रुपये में · समय भारतीय मानक समय में
Payment methods|भुगतान के तरीके
Payment method breakdown|भुगतान के तरीकों का विवरण
PAYMENT METHOD|भुगतान का तरीका
Billing receipts plus later ledger collections|बिल का भुगतान और बाद में खाता-बही में की गई वसूली
Later collections|बाद में की गई वसूली
Collected at original billing|मूल बिल बनाते समय प्राप्त राशि
Refunds paid|दिए गए रिफंड
Refund paid|दिया गया रिफंड
Net receipts|शुद्ध प्राप्त राशि
Net paid|शुद्ध भुगतान
Total received|कुल प्राप्त राशि
Customer receipts|ग्राहकों से प्राप्त राशि
Outstanding udhaar|बकाया उधार
New udhaar|नया उधार
Outstanding as of end (all cashiers)|अंतिम तारीख तक बकाया (सभी कैशियर)
All customers & cashiers · as of report end date|सभी ग्राहक एवं कैशियर · रिपोर्ट की अंतिम तारीख तक
Customer dues|ग्राहकों का बकाया
Customer collections & refunds|ग्राहकों से वसूली एवं रिफंड
Collections & refunds|वसूली एवं रिफंड
Outstanding customer balances|ग्राहकों की बकाया राशि
Unpaid amount at original billing in period|इस अवधि में मूल बिल बनाते समय बकाया रही राशि
Opening balances included|प्रारंभिक बकाया शामिल है
Invoice-wise sales|बिल के अनुसार बिक्री
Invoices|बिल
Invoice|बिल
INVOICE|बिल
SALE INVOICE|बिक्री बिल
TAX INVOICE|कर चालान
Invoice / debit|बिल / नामे
Invoice / ledger|बिल / खाता-बही
Invoice / time (IST)|बिल / भारतीय समय
Invoice date / entry time (IST)|बिल की तारीख / दर्ज करने का समय
Invoice not found.|बिल नहीं मिला।
Print / Save PDF|प्रिंट करें / पीडीएफ सहेजें
View / print|देखें / प्रिंट करें
Invoice saved. Press Enter or click Print to print / save PDF.|बिल सहेज दिया गया है। प्रिंट या पीडीएफ के लिए Enter अथवा प्रिंट बटन दबाएँ।
Open an invoice or return note before printing.|प्रिंट करने से पहले बिल या वापसी नोट खोलें।
A4 invoice|ए4 बिल
80 mm thermal receipt|80 मिमी थर्मल रसीद
Invoice logo could not load. Please check Store settings and retry.|बिल का लोगो लोड नहीं हुआ। दुकान की सेटिंग्स जाँचकर फिर कोशिश करें।
Invoice logo could not load. Please check the saved store logo and retry.|बिल का लोगो लोड नहीं हुआ। सहेजा गया लोगो जाँचकर फिर कोशिश करें।
Invoice logo is still loading. Please try printing again.|लोगो अभी लोड हो रहा है। दोबारा प्रिंट करने की कोशिश करें।
Preparing invoice and logo…|बिल और लोगो तैयार किए जा रहे हैं…
Unable to prepare invoice logo|बिल का लोगो तैयार नहीं हो पाया
Authorised signatory: __________|अधिकृत हस्ताक्षर: __________
Authorised signatory: __________________|अधिकृत हस्ताक्षर: __________________
Prescription register · Schedule H / H1|पर्ची रजिस्टर · शेड्यूल H / H1
Prescriptions|डॉक्टर की पर्चियाँ
Recent invoices shown here; use the export for the full prescription history.|यहाँ हाल के बिल दिखाए गए हैं। सभी पर्चियों का हिसाब निर्यात करके देखें।
Retain prescription references and original records according to applicable requirements.|लागू आवश्यकताओं के अनुसार डॉक्टर की पर्चियाँ और मूल रिकॉर्ड सुरक्षित रखें।
Patient|मरीज़
Patient name|मरीज़ का नाम
Prescriber|पर्ची लिखने वाला डॉक्टर
Prescriber / address|डॉक्टर / पता
Prescriber name|डॉक्टर का नाम
Prescriber address|डॉक्टर का पता
Prescription reference|पर्ची का संदर्भ नंबर
Rx reference|पर्ची का संदर्भ
Export prescription CSV|पर्चियों की सीएसवी निकालें
Stock losses & operating costs|स्टॉक हानि एवं संचालन खर्च
Stock losses|स्टॉक हानि
Write off stock|स्टॉक हानि दर्ज करें
Write off batch stock|बैच की स्टॉक हानि दर्ज करें
Units to remove|हटाई जाने वाली इकाइयाँ
Units removed|हटाई गई इकाइयाँ
Record expense|खर्च दर्ज करें
Add expense|खर्च जोड़ें
Save expense|खर्च सहेजें
Opening cash ₹|प्रारंभिक नकदी ₹
Expected cash|अपेक्षित नकदी
Counted closing cash ₹|बंद करते समय गिनी गई नकदी ₹
Counted|गिनी गई राशि
Difference|अंतर
Counter closing|काउंटर बंद करने का हिसाब
Close counter|काउंटर बंद करें
Close your counter|अपना काउंटर बंद करें
Save closing|काउंटर का हिसाब सहेजें
Closed|बंद
Reopened|दोबारा खोला गया
Reopen|दोबारा खोलें
Reopen counter|काउंटर दोबारा खोलें
Reopen closed counter|बंद काउंटर दोबारा खोलें
Reopen a counter|काउंटर दोबारा खोलें
Cash expenses reduce expected cash at closing.|नकद खर्च काउंटर बंद करते समय अपेक्षित नकदी से घटाए जाते हैं।
Admin approval is recorded with a reason. Earlier closing records are retained.|कारण सहित व्यवस्थापक की अनुमति दर्ज होती है। पिछला हिसाब सुरक्षित रखा जाता है।
The previous closing remains in the audit history. Give a reason for resuming financial entries.|पिछला बंद करने का हिसाब रिकॉर्ड में रहेगा। आर्थिक प्रविष्टियाँ दोबारा चालू करने का कारण दें।
Payment register|भुगतान रजिस्टर
Direction|लेन-देन की दिशा
Received|प्राप्त राशि
Paid out|दी गई राशि
Search|खोजें
Search these records…|इन रिकॉर्ड में खोजें…
Search by name, salt or barcode|नाम, सॉल्ट या बारकोड से खोजें
Product, category, salt, barcode, rack…|उत्पाद, श्रेणी, सॉल्ट, बारकोड, रैक…
Sort by|इसके अनुसार क्रम लगाएँ
Order|क्रम
Ascending|बढ़ता क्रम
Descending|घटता क्रम
Rows|पंक्तियाँ
All|सभी
Previous|पिछला
Next|अगला
Reference|संदर्भ
Reference / name|संदर्भ / नाम
No records yet|अभी कोई रिकॉर्ड नहीं है
New records will appear here.|नए रिकॉर्ड यहाँ दिखेंगे।
No matching records|कोई मिलता-जुलता रिकॉर्ड नहीं है
Try another search or reset the filters.|कुछ और खोजें या फ़िल्टर रीसेट करें।
Filtering and sorting records…|रिकॉर्ड को फ़िल्टर और क्रमबद्ध किया जा रहा है…
Loading register…|रजिस्टर लोड हो रहा है…
Store & invoices|दुकान एवं बिल
Store identity & invoices|दुकान की जानकारी एवं बिल
Store name|दुकान का नाम
Store address|दुकान का पता
Store logo|दुकान का लोगो
Product image|उत्पाद का चित्र
Selected image preview|चुने गए चित्र का पूर्वावलोकन
Remove image|चित्र हटाएँ
Drug licence|दवा का लाइसेंस
Drug licence number(s)|दवा लाइसेंस नंबर
GSTIN|जीएसटीआईएन
GSTIN (optional)|जीएसटीआईएन (वैकल्पिक)
GST %|जीएसटी %
GST registered · charge GST|जीएसटी पंजीकृत · जीएसटी जोड़ें
State|राज्य
State code (two digits)|राज्य का कोड (दो अंक)
Invoice prefix (1–4 characters)|बिल का शुरुआती कोड (1–4 अक्षर)
Default invoice print size|बिल का सामान्य प्रिंट आकार
Interface language|सॉफ्टवेयर की भाषा
English|अंग्रेज़ी
हिन्दी navigation|हिन्दी (पूरा सॉफ्टवेयर)
Receipt footer|रसीद के अंत की पंक्ति
Save store settings|दुकान की सेटिंग्स सहेजें
Make it your store|अपनी दुकान के अनुसार बनाएँ
Appearance & workspace|दिखावट एवं कार्यक्षेत्र
Accent colour|मुख्य रंग
Layout density|लेआउट में दूरी
Comfortable|खुला लेआउट
Compact|कम जगह वाला लेआउट
Text size %|अक्षरों का आकार %
Show product images|उत्पाद के चित्र दिखाएँ
Compact menu by default|सामान्य रूप से छोटा मेनू रखें
Yes|हाँ
No|नहीं
Teal|हरा-नीला
Green|हरा
Blue|नीला
Purple|बैंगनी
Terracotta|मिट्टी जैसा लाल
Amber|सुनहरा
Product & billing defaults|उत्पाद एवं बिलिंग के सामान्य विकल्प
Default product type|सामान्य उत्पाद प्रकार
Default minimum stock|सामान्य न्यूनतम स्टॉक
Default payment method|सामान्य भुगतान तरीका
Allow credit / udhaar|उधार बिक्री की अनुमति
Maximum sale discount %|बिक्री पर अधिकतम छूट %
Bill rounding|बिल का पूर्णांकन
Nearest rupee|निकटतम रुपया
Keep paise|पैसे सहित रखें
Manage categories, units, brands and racks from Products & stock. Add, rename, deactivate or remove unused entries there.|उत्पाद एवं स्टॉक में श्रेणियाँ, इकाइयाँ, ब्रांड और रैक व्यवस्थित करें। वहाँ नई प्रविष्टि जोड़ें, नाम बदलें, निष्क्रिय करें या बिना इस्तेमाल की प्रविष्टि हटाएँ।
Automatic backup policy|स्वचालित बैकअप के नियम
Backup interval · hours|बैकअप के बीच अंतर · घंटे
Keep automatic backups · days|स्वचालित बैकअप रखने की अवधि · दिन
Automatic backups run while the application is open. Retention applies only to managed automatic backups; manual and migration safety copies are retained. Saving these settings applies billing rules on the server as well as the screen.|ऐप खुले रहने पर स्वचालित बैकअप बनते हैं। रखने की अवधि केवल स्वचालित बैकअप पर लागू होती है; मैन्युअल और सुरक्षा प्रतियाँ सुरक्षित रहती हैं। ये सेटिंग्स बिलिंग के सर्वर और स्क्रीन दोनों पर लागू होती हैं।
Staff access|कर्मचारियों की पहुँच
Add staff|कर्मचारी जोड़ें
Add staff account|कर्मचारी का खाता जोड़ें
Edit staff account|कर्मचारी का खाता बदलें
Full name|पूरा नाम
Role|भूमिका
Account active|खाता सक्रिय है
Save staff account|कर्मचारी का खाता सहेजें
admin|व्यवस्थापक
manager|प्रबंधक
cashier|कैशियर
Cashiers bill and collect customer payments. Managers handle purchases, returns and reports. Admins manage access and recovery.|कैशियर बिल बनाते और ग्राहकों से भुगतान लेते हैं। प्रबंधक खरीद, वापसी और रिपोर्ट संभालते हैं। व्यवस्थापक पहुँच और डेटा बहाली संभालते हैं।
Your account|आपका खाता
Backups & recovery|बैकअप एवं डेटा बहाली
System health|सिस्टम की जाँच
Verify backup recovery|बैकअप से बहाली की जाँच करें
Automatic backups follow your configured interval while the application is open. Backups contain customer and prescription data; keep downloaded copies in a protected location.|ऐप खुले रहने पर तय अंतराल से बैकअप बनता है। इसमें ग्राहकों और पर्चियों का डेटा होता है; डाउनलोड की गई प्रतियाँ सुरक्षित स्थान पर रखें।
Download backup|बैकअप डाउनलोड करें
Restore backup…|बैकअप से बहाल करें…
Restore a backup|बैकअप से डेटा बहाल करें
Pharma One backup|Pharma One का बैकअप
This replaces India edition data and signs everyone out. A safety backup is saved before restore.|इससे वर्तमान डेटा बदलेगा और सभी उपयोगकर्ता लॉगआउट होंगे। पहले सुरक्षा बैकअप बनाया जाएगा।
Type RESTORE to confirm replacement|पुष्टि के लिए RESTORE लिखें
Restore data|डेटा बहाल करें
Data restored. Sign in with the restored account.|डेटा बहाल हो गया है। बहाल किए गए खाते से लॉगिन करें।
Backup saved locally and downloaded.|बैकअप कंप्यूटर में सहेजा गया और डाउनलोड कर दिया गया है।
Preparing backup…|बैकअप तैयार हो रहा है…
Restoring and verifying a separate backup copy…|अलग बैकअप प्रति की बहाली और जाँच जारी है…
Verifying and restoring your backup…|आपके बैकअप की जाँच और बहाली जारी है…
Healthy|सब ठीक है
Not run|अभी जाँच नहीं हुई
Software licence|सॉफ्टवेयर लाइसेंस
Activate your software|अपना सॉफ्टवेयर चालू करें
Enter a valid activation key to sign in. Your store data is preserved.|लॉगिन के लिए मान्य एक्टिवेशन कुंजी भरें। दुकान का डेटा सुरक्षित है।
Activation key|एक्टिवेशन कुंजी
Activate licence|लाइसेंस चालू करें
Activate or renew licence|लाइसेंस चालू करें या अवधि बढ़ाएँ
Lifetime licence active|आजीवन लाइसेंस सक्रिय है
Validity: Lifetime|वैधता: आजीवन
Machine ID|मशीन आईडी
Machine ID · share this with your software provider|मशीन आईडी · इसे अपने सॉफ्टवेयर प्रदाता को दें
Paste the complete key supplied for this machine. Your store data and account stay the same.|इस मशीन के लिए दी गई पूरी कुंजी चिपकाएँ। दुकान का डेटा और खाता नहीं बदलेगा।
Licence activated successfully.|लाइसेंस सफलतापूर्वक चालू हो गया है।
Trial or licence expired. Enter a valid activation key to continue.|ट्रायल या लाइसेंस की अवधि पूरी हो गई है। आगे चलाने के लिए मान्य कुंजी भरें।
Computer clock moved backwards. Correct the date and time.|कंप्यूटर की घड़ी पीछे की गई है। तारीख और समय सही करें।
Invalid licence key, incorrect machine, or activation date is in the future.|लाइसेंस कुंजी या मशीन गलत है, अथवा एक्टिवेशन की तारीख अभी नहीं आई है।
This licence has expired.|इस लाइसेंस की अवधि पूरी हो गई है।
Help & support|सहायता एवं संपर्क
Need help with your store, activation or billing? Contact our support team.|दुकान, लाइसेंस या बिलिंग में सहायता चाहिए? हमारी सहायता टीम से संपर्क करें।
Email support|ईमेल से सहायता
Call support|फोन से सहायता
WhatsApp support|व्हाट्सऐप से सहायता
Open your email app|ईमेल ऐप खोलें
Call this number|इस नंबर पर कॉल करें
Open WhatsApp chat|व्हाट्सऐप पर बात करें
Billing works offline. Email and WhatsApp require an internet connection.|बिलिंग बिना इंटरनेट के चलती है। ईमेल और व्हाट्सऐप के लिए इंटरनेट आवश्यक है।
Developed by|निर्माता
Powered by|द्वारा संचालित
Choose your own billing shortcuts. These settings are saved only for your account.|बिलिंग के लिए अपनी पसंद की कुंजियाँ चुनें। ये विकल्प केवल आपके खाते के लिए सहेजे जाएँगे।
Click a shortcut box, then press a function key or a Ctrl / Alt combination. Escape always exits full-screen billing. Browser and Windows keys are reserved.|कुंजी वाले बॉक्स पर क्लिक करके फ़ंक्शन कुंजी या Ctrl / Alt के साथ कोई कुंजी दबाएँ। Esc से पूरी स्क्रीन वाली बिलिंग बंद होगी। ब्राउज़र और विंडोज की कुंजियाँ आरक्षित हैं।
Find / scan product|उत्पाद खोजें / स्कैन करें
Checkout bill|बिल का भुगतान करें
Hold current bill|वर्तमान बिल रोककर रखें
Open held bills|रोके हुए बिल खोलें
Toggle full-screen billing|पूरी स्क्रीन वाली बिलिंग चालू / बंद करें
Go to point of sale|बिलिंग पर जाएँ
Not assigned|कोई कुंजी तय नहीं है
Press Backspace or Delete in a box to disable that shortcut.|शॉर्टकट हटाने के लिए बॉक्स में Backspace या Delete दबाएँ।
Save my shortcuts|मेरे शॉर्टकट सहेजें
Restore default keys|सामान्य कुंजियाँ वापस रखें
Use a function key or a Ctrl / Alt key combination.|फ़ंक्शन कुंजी या Ctrl / Alt के साथ कोई कुंजी चुनें।
Use Ctrl, Alt and Shift modifiers only.|केवल Ctrl, Alt और Shift के साथ संयोजन बनाएँ।
This key is reserved by the browser or Windows. Choose another shortcut.|यह कुंजी ब्राउज़र या विंडोज के लिए आरक्षित है। दूसरी कुंजी चुनें।
Invalid shortcut settings.|शॉर्टकट के विकल्प सही नहीं हैं।
Import CSV|सीएसवी से डेटा जोड़ें
Export CSV|सीएसवी निकालें
Import product CSV|सीएसवी से उत्पाद जोड़ें
Export filtered product CSV|फ़िल्टर वाले उत्पादों की सीएसवी निकालें
Export sales CSV|बिक्री की सीएसवी निकालें
Export full report CSV|पूरी रिपोर्ट की सीएसवी निकालें
Export product IDs|उत्पादों की आईडी निकालें
Choose a CSV file|सीएसवी फ़ाइल चुनें
Choose UTF-8 CSV file|यूटीएफ-8 सीएसवी फ़ाइल चुनें
CSV file|सीएसवी फ़ाइल
Download CSV template|सीएसवी का प्रारूप डाउनलोड करें
Validate & preview|जाँचें और पूर्वावलोकन देखें
Validate & import medicines|जाँचकर दवाइयाँ जोड़ें
Choose another file|दूसरी फ़ाइल चुनें
Import 1–1,000 rows at once|एक बार में 1–1,000 पंक्तियाँ जोड़ें
Showing the first 20 records; all validated records will be imported.|पहले 20 रिकॉर्ड दिख रहे हैं; जाँचे गए सभी रिकॉर्ड जोड़े जाएँगे।
Nothing has been saved. Confirm to import the entire file.|अभी कुछ सहेजा नहीं गया है। पूरी फ़ाइल जोड़ने के लिए पुष्टि करें।
Adds new records only. Existing customer/vendor details and opening balances are never overwritten.|केवल नए रिकॉर्ड जुड़ेंगे। पुराने ग्राहक / सप्लायर की जानकारी और प्रारंभिक बकाया नहीं बदलेगा।
Vendor name is required. Duplicate vendor names, phones or GSTINs are rejected.|सप्लायर का नाम आवश्यक है। पहले से मौजूद नाम, फोन या जीएसटीआईएन स्वीकार नहीं किए जाएँगे।
CSV must be smaller than 1 MB|सीएसवी फ़ाइल 1 एमबी से छोटी होनी चाहिए
CSV is empty|सीएसवी फ़ाइल खाली है
CSV headers must be unique and non-empty|सीएसवी में कॉलम के नाम अलग-अलग और भरे होने चाहिए
Invalid CSV quote|सीएसवी में उद्धरण चिह्न गलत है
Unclosed CSV quote|सीएसवी में उद्धरण चिह्न बंद नहीं हुआ है
Unexpected text after a quoted CSV field|सीएसवी में उद्धरण वाले मान के बाद गलत अक्षर हैं
Preparing export…|निर्यात फ़ाइल तैयार हो रही है…
Validating and importing medicines…|दवाइयों की जाँच करके जोड़ा जा रहा है…
Resizing image…|चित्र का आकार बदला जा रहा है…
Choose a PNG, JPEG or WebP image smaller than 5 MB|5 एमबी से छोटा पीएनजी, जेपीईजी या वेबपी चित्र चुनें
PNG, JPEG or WebP, up to 5 MB. Resized locally for offline storage.|5 एमबी तक का पीएनजी, जेपीईजी या वेबपी चित्र। ऑफ़लाइन संग्रह के लिए कंप्यूटर पर ही आकार बदलेगा।
Saved locally on your store server.|दुकान के कंप्यूटर पर सहेजा गया है।
Welcome. Complete store settings, add medicines and a vendor, then record your first purchase to bring stock in.|स्वागत है। दुकान की सेटिंग्स पूरी करें, उत्पाद और सप्लायर जोड़ें, फिर स्टॉक लाने के लिए पहली खरीद दर्ज करें।
Stay on top of sales, stock and upcoming expiries.|बिक्री, स्टॉक और आने वाली एक्सपायरी पर नज़र रखें।
Good morning|सुप्रभात
Good afternoon|नमस्कार
Good evening|शुभ संध्या
Your draft was restored. Re-select files or re-enter passwords if needed.|आपका अधूरा कार्य वापस खोल दिया गया है। आवश्यक हो तो फ़ाइल फिर चुनें या पासवर्ड भरें।
tablet|टैबलेट
capsule|कैप्सूल
piece|नग
bottle|बोतल
tube|ट्यूब
sachet|सैशे
packet|पैकेट
pair|जोड़ी
roll|रोल
kit|किट
device|उपकरण
strip|पत्ता
box|डिब्बा
pack|पैक
carton|कार्टन
Unit names|इकाइयों के नाम
Units incl. free|मुफ़्त सहित इकाइयाँ
Not enough unexpired stock|पर्याप्त वैध स्टॉक नहीं है
Permission denied|इस कार्य की अनुमति नहीं है
Manager access required|प्रबंधक की अनुमति आवश्यक है
Store is already configured|दुकान का खाता पहले से बना हुआ है
Session verification failed; sign in again|लॉगिन सत्र की पुष्टि नहीं हुई; दोबारा लॉगिन करें
Operation failed. Check server logs.|कार्य पूरा नहीं हुआ। सहायता टीम से संपर्क करें।
Password must have 12–128 characters|पासवर्ड 12–128 अक्षरों का होना चाहिए
Current password is incorrect|वर्तमान पासवर्ड गलत है
Username already exists|यह उपयोगकर्ता नाम पहले से मौजूद है
Your counter is closed for today. Ask an admin to reopen it.|आज का काउंटर बंद है। व्यवस्थापक से दोबारा खोलने को कहें।
Check required|जाँच आवश्यक है
Beginning|शुरुआत
Latest|सबसे नया
Total records|कुल रिकॉर्ड
Bills|बिल
Lines|पंक्तियाँ
Party|संबंधित खाता
Note|टिप्पणी
Unregistered|अपंजीकृत
Billing|बिलिंग
Billed|बिल बनाया गया
Manage|प्रबंधन
Type|प्रकार
Empty|खाली
Add records to begin.|शुरू करने के लिए रिकॉर्ड जोड़ें।
CUSTOMER BALANCES (all cashiers, as of report end)|ग्राहकों का बकाया (सभी कैशियर, रिपोर्ट की अंतिम तारीख तक)
Credit / Udhaar ·|उधार ·
Return credits|वापसी की जमा राशि
Finance report views|वित्तीय रिपोर्ट के भाग
HSN / GST|एचएसएन / जीएसटी
Enter salt|सॉल्ट लिखें
Example medicine|उदाहरण की दवा
Example personal care product|व्यक्तिगत देखभाल का उदाहरण उत्पाद
Export exceeds 100,000 records. Choose a smaller date range.|रिकॉर्ड 1,00,000 से अधिक हैं। छोटी तारीख अवधि चुनें।
Import 1–1000 products at once|एक बार में 1–1000 उत्पाद जोड़ें
Manager access is required for CSV import.|सीएसवी से डेटा जोड़ने के लिए प्रबंधक की अनुमति आवश्यक है।
Missing required columns:|ये आवश्यक कॉलम नहीं हैं:
PAYMENTS: Recorded time IST|भुगतान: दर्ज समय भारतीय मानक समय में
Later collections settle earlier customer balances. Refunds are money paid out; a return credit may remain in the customer ledger until settled.|बाद की वसूली पुराने ग्राहक बकाया को चुकाती है। रिफंड दी गई राशि है; वापसी की जमा राशि हिसाब पूरा होने तक ग्राहक की खाता-बही में रह सकती है।
Use the template headers. This adds product masters only; stock must enter through purchase invoices. CSV must be UTF-8.|प्रारूप में दिए गए कॉलम इस्तेमाल करें। इससे केवल उत्पाद जुड़ेंगे; स्टॉक खरीद के बिल से दर्ज करें। सीएसवी यूटीएफ-8 में होनी चाहिए।
Loading payment and udhaar report�|भुगतान एवं उधार की रिपोर्ट लोड हो रही है…
Loading payment and udhaar report…|भुगतान एवं उधार की रिपोर्ट लोड हो रही है…
Preparing full payment and udhaar report…|पूरी भुगतान एवं उधार रिपोर्ट तैयार हो रही है…
Crore|करोड़
Lakh|लाख
Hundred|सौ
Thousand|हज़ार
Rupees|रुपये
Paise|पैसे
Only|मात्र
Zero|शून्य
Paid amount|भुगतान की राशि
Purchase quantity|खरीद की मात्रा
Free quantity|मुफ़्त प्राप्त मात्रा
Return units|वापसी की इकाइयाँ
Hold 1–200 cart items|बिल में 1–200 उत्पाद रोककर रखें
Add 1–200 items|1–200 उत्पाद जोड़ें
Import 1–1000 medicine records|एक बार में 1–1000 दवाइयाँ जोड़ें
Import 1–1,000 CSV rows at once|एक बार में 1–1,000 सीएसवी पंक्तियाँ जोड़ें
Choose customers or vendors|ग्राहक या सप्लायर चुनें
Vendor phone must contain 7–15 digits|सप्लायर का फोन नंबर 7–15 अंकों का होना चाहिए
Vendor already exists (matching name, phone or GSTIN)|यह सप्लायर पहले से है (नाम, फोन या जीएसटीआईएन मिल रहा है)
Product is inactive|उत्पाद निष्क्रिय है
Paid amount must be a valid non-negative number|भुगतान की राशि सही होनी चाहिए और ऋणात्मक नहीं हो सकती
Payment mode must be Cash, UPI, Card or Bank|भुगतान का तरीका नकद, यूपीआई, कार्ड या बैंक होना चाहिए
Choose a valid purchase unit or unit code|खरीद की सही इकाई या इकाई का कोड चुनें
Payment mode is required when a paid amount is entered|भुगतान की राशि भरने पर भुगतान का तरीका चुनना आवश्यक है
This request ID was already used for different data|यह अनुरोध नंबर दूसरी जानकारी के लिए पहले इस्तेमाल हो चुका है
Cashiers can access customer accounts only|कैशियर केवल ग्राहक खातों का उपयोग कर सकते हैं
Only today’s closed counter can be reopened|केवल आज बंद किया गया काउंटर दोबारा खोला जा सकता है
Write-off exceeds batch stock|स्टॉक हानि की मात्रा बैच के स्टॉक से अधिक है
Choose A4 or 80 mm invoice format|ए4 या 80 मिमी का प्रिंट आकार चुनें
Use a two-digit Indian state code|भारतीय राज्य का दो अंकों वाला कोड भरें
GSTIN format/state mismatch|जीएसटीआईएन का प्रारूप या राज्य का कोड मेल नहीं खाता
GSTIN required for GST registration|जीएसटी पंजीकरण के लिए जीएसटीआईएन आवश्यक है
Invoice prefix must be 1–4 letters/numbers|बिल का शुरुआती कोड 1–4 अक्षर या अंक का होना चाहिए
Cannot disable or demote your own admin account|अपने व्यवस्थापक खाते को निष्क्रिय करना या उसकी भूमिका घटाना संभव नहीं है
This entry is used by products. Deactivate it instead.|यह प्रविष्टि उत्पादों में इस्तेमाल हो रही है। इसे हटाने के बजाय निष्क्रिय करें।
An entry with this name already exists|इस नाम की प्रविष्टि पहले से मौजूद है
Keep at least one active entry|कम से कम एक प्रविष्टि सक्रिय रखें
Maximum 1,000 entries per master|हर सूची में अधिकतम 1,000 प्रविष्टियाँ रख सकते हैं
Choose a supported base unit|समर्थित मूल इकाई चुनें
Retail products cannot use a medicine prescription schedule|सामान्य उत्पादों में दवा की पर्ची वाला शेड्यूल लागू नहीं हो सकता
HSN must contain 4–8 digits|एचएसएन में 4–8 अंक होने चाहिए
Barcode already exists|यह बारकोड पहले से मौजूद है
Pack conversion, product type, base unit or expiry tracking cannot change after stock receipt; create a new product|स्टॉक प्राप्त होने के बाद पैक का अनुपात, उत्पाद प्रकार, मूल इकाई या एक्सपायरी का हिसाब नहीं बदल सकता; नया उत्पाद बनाएँ
Customer mobile number must contain 10 digits (optional +91 prefix)|ग्राहक का मोबाइल नंबर 10 अंकों का होना चाहिए (आगे +91 लगा सकते हैं)
Customer with this mobile already exists. Search and select that customer.|इस मोबाइल नंबर का ग्राहक पहले से है। उसे खोजकर चुनें।
Customer with this phone already exists. Search and select that customer.|इस फोन नंबर का ग्राहक पहले से है। उसे खोजकर चुनें।
Opening balance cannot be changed after creation|खाता बनाने के बाद प्रारंभिक बकाया नहीं बदल सकता
Supplier invoice already entered|सप्लायर का यह बिल पहले दर्ज हो चुका है
Purchase date cannot be in the future|खरीद की तारीख भविष्य की नहीं हो सकती
Purchase quantity is too large|खरीद की मात्रा बहुत अधिक है
Same batch has a different expiry date|इसी बैच की दूसरी एक्सपायरी तारीख दर्ज है
Purchase rate and MRP must be positive|खरीद की कीमत और एमआरपी शून्य से अधिक होनी चाहिए
Purchase cost exceeds MRP|खरीद की लागत एमआरपी से अधिक है
Payment exceeds purchase total|भुगतान खरीद की कुल राशि से अधिक है
Complete store address and drug licence in Settings first|पहले सेटिंग्स में दुकान का पता और दवा लाइसेंस भरें
Schedule X sales are disabled pending a dedicated controlled-drug workflow|अलग नियंत्रित-दवा प्रक्रिया तैयार होने तक शेड्यूल X की बिक्री बंद है
Prescription patient, prescriber, address and reference are required|पर्ची के लिए मरीज़, डॉक्टर, पता और संदर्भ नंबर आवश्यक हैं
Customer name is required for checkout|बिल बनाने के लिए ग्राहक का नाम आवश्यक है
Credit sales are disabled in store settings|दुकान की सेटिंग्स में उधार बिक्री बंद है
Payment exceeds bill total; enter amount collected excluding change|भुगतान बिल की राशि से अधिक है; छुट्टे लौटाने के बाद रखी गई राशि भरें
Select a customer for credit/udhaar sale|उधार बिक्री के लिए ग्राहक चुनें
Quantities are in base units (tablets). Returns cannot exceed original quantities. Expired/damaged customer returns should not be restocked.|मात्रा मूल इकाइयों में है। वापसी मूल मात्रा से अधिक नहीं हो सकती। एक्सपायर या खराब माल को स्टॉक में वापस न जोड़ें।
For damaged, expired or missing units. This reduces stock with a permanent reason and cost record; use Purchases for new inward stock.|खराब, एक्सपायर या गायब माल की हानि दर्ज करें। इससे कारण और लागत के रिकॉर्ड सहित स्टॉक घटेगा; नया माल खरीद में दर्ज करें।
Thank you. Please retain this invoice.|धन्यवाद। कृपया यह बिल सुरक्षित रखें।
HSN|एचएसएन
GST|जीएसटी
DL|दवा लाइसेंस
Drug licence|दवा लाइसेंस
Disc|छूट
MRP|एमआरपी
Taxable value|कर योग्य मूल्य
80 mm receipt · Press Enter or click Print to print / save PDF.|80 मिमी रसीद · प्रिंट या पीडीएफ के लिए Enter अथवा प्रिंट बटन दबाएँ।
DEMONSTRATION ONLY — not a valid commercial invoice|केवल प्रदर्शन के लिए — यह वैध व्यावसायिक बिल नहीं है
Offline & ready|ऑफ़लाइन एवं तैयार
YOUR DAILY STORE PULSE|आपकी दुकान का दैनिक हाल
login|लॉगिन
setup|खाता बनाना
settings|सेटिंग्स
shortcuts|शॉर्टकट
sale|बिक्री
purchase|खरीद
master|मुख्य सूची
backup|बैकअप
restore|डेटा बहाली
import|डेटा जोड़ना
export|निर्यात
licence|लाइसेंस
80 mm receipt|80 मिमी रसीद
+ Add new customer here|+ यहाँ नया ग्राहक जोड़ें
Language|भाषा
Archive|संग्रह में रखें
Archived|संग्रह में रखा गया
Restore|वापस सक्रिय करें
Confirm|पुष्टि करें
Confirm this action|इस कार्य की पुष्टि करें
Delete record|रिकॉर्ड हटाएँ
Archive record|रिकॉर्ड संग्रह में रखें
Restore record|रिकॉर्ड वापस सक्रिय करें
Only unused records can be deleted. Records with transaction history must be archived.|केवल बिना इस्तेमाल के रिकॉर्ड हटाए जा सकते हैं। लेन-देन वाले रिकॉर्ड को संग्रह में रखें।
Owner access required|मालिक की अनुमति आवश्यक है
Enter a reason of 3–500 characters|3–500 अक्षरों में कारण लिखें
This record has transaction history. Archive it instead.|इस रिकॉर्ड का लेन-देन का इतिहास है। इसे हटाने के बजाय संग्रह में रखें।
Settle the outstanding balance before archiving this account|इस खाते को संग्रह में रखने से पहले बकाया का हिसाब पूरा करें
Restore this archived account before using it|इस खाते को इस्तेमाल करने से पहले वापस सक्रिय करें
Cancel invoice|बिल रद्द करें
Cancelled|रद्द किया गया
The original invoice stays in history. A full credit/debit note reverses its stock and ledger amount. Recorded payments remain as party credit; settle refunds from the ledger.|मूल बिल इतिहास में रहेगा। पूर्ण जमा / नामे नोट से स्टॉक और खाते की राशि उलट जाएगी। पहले का भुगतान खाते की जमा राशि रहेगा; रिफंड का हिसाब खाता-बही से पूरा करें।
Goods are in the store / were not supplied|सामान दुकान में है / ग्राहक को दिया नहीं गया है
Walk-in payment has been refunded|सामान्य ग्राहक का भुगतान वापस कर दिया गया है
Refund mode|रिफंड का तरीका
Confirm that the goods are in the store|पुष्टि करें कि सामान दुकान में है
Confirm the walk-in refund before cancelling|रद्द करने से पहले सामान्य ग्राहक के रिफंड की पुष्टि करें
Invoice is already cancelled|बिल पहले ही रद्द हो चुका है
This invoice already has returns. Use the remaining-quantity return workflow.|इस बिल में वापसी पहले हो चुकी है। बाकी मात्रा की वापसी वाली प्रक्रिया इस्तेमाल करें।
Not enough batch stock for return|वापसी के लिए बैच में पर्याप्त स्टॉक नहीं है
Type to search…|खोजने के लिए लिखें…
Choose a suggestion from the list.|सूची के सुझावों में से एक चुनें।
Sr.|क्र.
Select current page|इस पेज के रिकॉर्ड चुनें
Delete selected|चुने हुए हटाएँ
Delete selected records|चुने हुए रिकॉर्ड हटाएँ
Only unused records can be deleted. If any selection has transaction history, nothing is deleted.|केवल बिना लेनदेन वाले रिकॉर्ड हटेंगे। किसी चुने रिकॉर्ड में लेनदेन का इतिहास होने पर कोई रिकॉर्ड नहीं हटेगा।
Delete staff|स्टाफ हटाएँ
This removes staff access. Their past bills and audit records remain.|स्टाफ का प्रवेश बंद होगा। पुराने बिल और ऑडिट रिकॉर्ड बने रहेंगे।
You cannot delete your own account|आप अपना खाता नहीं हटा सकते
Choose your own software shortcuts. These settings are saved only for your account.|पूरे सॉफ्टवेयर के लिए अपनी शॉर्टकट कुंजियाँ चुनें। ये सेटिंग केवल आपके खाते में सहेजी जाएँगी।
Open overview|सारांश खोलें
Open products & stock|उत्पाद और स्टॉक खोलें
Open purchases|खरीद खोलें
Open vendors|विक्रेता खोलें
Open customers|ग्राहक खोलें
Open returns|वापसी खोलें
Open reports|रिपोर्ट खोलें
Open cash & closing|नकद और समापन खोलें
Open settings|सेटिंग खोलें
Add product|उत्पाद जोड़ें
Add purchase|खरीद जोड़ें
Add customer|ग्राहक जोड़ें
Add vendor|विक्रेता जोड़ें
Close counter|काउंटर बंद करें
Open help|सहायता खोलें
Open keyboard shortcuts|कीबोर्ड शॉर्टकट खोलें
Keep me signed in on this device (90 days)|इस डिवाइस पर मेरा लॉगिन बनाए रखें (90 दिन)
Off: sign in for each new session. Sign out, password changes and licence expiry end remembered access.|बंद होने पर हर नए सत्र में लॉगिन करें। साइन आउट, पासवर्ड बदलने या लाइसेंस समाप्त होने पर सहेजा गया प्रवेश समाप्त होगा।
Save login preference|लॉगिन विकल्प सहेजें
Choose whether to remember this login|चुनें कि लॉगिन बनाए रखना है या नहीं
Keep at least one active owner account|कम से कम एक सक्रिय मालिक खाता रखें
This staff account was deleted|यह स्टाफ खाता हटाया जा चुका है
Select 1–100 different records|1 से 100 अलग रिकॉर्ड चुनें
selected|चुने गए
Forgot password?|पासवर्ड भूल गए?
Reset your password|अपना पासवर्ड रीसेट करें
Enter your username and the complete active licence key for this computer. Your old password is not required.|अपना यूज़रनेम और इस कंप्यूटर की पूरी सक्रिय लाइसेंस कुंजी भरें। पुराने पासवर्ड की जरूरत नहीं है।
Activate a valid licence first. A trial or licence number alone cannot reset passwords. Keep your licence key private.|पहले वैध लाइसेंस सक्रिय करें। केवल ट्रायल या लाइसेंस नंबर से पासवर्ड रीसेट नहीं होगा। अपनी लाइसेंस कुंजी गुप्त रखें।
Active licence key|सक्रिय लाइसेंस कुंजी
Confirm new password|नए पासवर्ड की पुष्टि करें
Use 12–128 characters. Resetting signs this account out of all sessions.|12 से 128 अक्षरों का पासवर्ड रखें। रीसेट करने पर इस खाते के सभी लॉगिन सत्र बंद हो जाएँगे।
Verify licence & reset password|लाइसेंस जाँचें और पासवर्ड रीसेट करें
Back to sign in|लॉगिन पर वापस जाएँ
Password reset successfully. Sign in with your new password.|पासवर्ड रीसेट हो गया। नए पासवर्ड से लॉगिन करें।
Password reset requires an activated, currently valid licence. Trial access is not sufficient.|पासवर्ड रीसेट के लिए सक्रिय और अभी वैध लाइसेंस जरूरी है। ट्रायल से रीसेट नहीं होगा।
Enter the same active licence key used on this computer.|इस कंप्यूटर पर सक्रिय की गई वही पूरी लाइसेंस कुंजी भरें।
New password and confirmation must match.|नया पासवर्ड और उसकी पुष्टि एक जैसी होनी चाहिए।
Too many password reset attempts. Try again after 15 minutes.|पासवर्ड रीसेट की बहुत कोशिशें हुई हैं। 15 मिनट बाद दोबारा प्रयास करें।
Account is unavailable for password reset. Check the username or contact the owner.|इस खाते का पासवर्ड रीसेट नहीं हो सकता। यूज़रनेम जाँचें या मालिक से संपर्क करें।
Enter the account username|खाते का यूज़रनेम भरें
Scan barcode|बारकोड स्कैन करें
Focus the barcode field, then scan the product|बारकोड फ़ील्ड में कर्सर रखकर उत्पाद स्कैन करें
Click Scan barcode, then scan the product.|बारकोड स्कैन करें बटन दबाएँ, फिर उत्पाद स्कैन करें।
Ready to scan. Scan the product barcode now.|स्कैन के लिए तैयार। अब उत्पाद का बारकोड स्कैन करें।
Barcode entered. Check the code before saving.|बारकोड भर गया है। सहेजने से पहले कोड जाँच लें।
Add products|उत्पाद जोड़ें
Add stock|स्टॉक जोड़ें
Back to list|सूची पर वापस जाएँ
Add row|पंक्ति जोड़ें
Product rows|उत्पाद की पंक्तियाँ
Stock rows|स्टॉक की पंक्तियाँ
Product entry table|उत्पाद दर्ज करने की तालिका
Stock entry table|स्टॉक दर्ज करने की तालिका
General item|सामान्य उत्पाद
Type|प्रकार
Sell by|बिक्री की इकाई
Shelf|शेल्फ
Units in one pack|एक पैक में इकाइयाँ
Packs in one box|एक डिब्बे में पैक
Low stock alert at|कम स्टॉक की चेतावनी सीमा
Track expiry|एक्सपायरी दर्ज करें
Add stock and prices from a supplier bill.|सप्लायर के बिल से स्टॉक और कीमतें जोड़ें।
Save products|उत्पाद सहेजें
Choose a supplier|सप्लायर चुनें
Bill no.|बिल नंबर
Bill date|बिल की तारीख
Batch no.|बैच नंबर
Buy by|खरीद की इकाई
Qty billed|बिल में मात्रा
Free qty|मुफ़्त मात्रा
Buy rate ₹|खरीद दर ₹
Buy rate before GST|GST से पहले खरीद दर
MRP as printed|पैक पर छपी MRP
Line total|पंक्ति का कुल
Choose product|उत्पाद चुनें
Enter both rates for the unit selected in Buy by.|दोनों दरें चुनी हुई खरीद इकाई के हिसाब से भरें।
Paid by|भुगतान का तरीका
Still to pay|बाकी भुगतान
Save stock|स्टॉक सहेजें
Product not found.|उत्पाद नहीं मिला।
Add up to 100 product rows at once|एक बार में 100 तक उत्पाद जोड़ें
Add up to 200 stock rows at once|एक बार में 200 तक स्टॉक पंक्तियाँ जोड़ें
Filters & sorting|फ़िल्टर और क्रम
Import products CSV|CSV से उत्पाद जोड़ें
Import stock CSV|CSV से स्टॉक जोड़ें
Import purchases CSV|CSV से खरीद जोड़ें
One row per product and batch. Rows with the same supplier and bill number are grouped into one purchase.|हर उत्पाद और बैच की एक पंक्ति रखें। एक ही सप्लायर और बिल नंबर की पंक्तियाँ एक खरीद में जुड़ेंगी।
Create multiple catalogue products. Use Import stock CSV afterwards to receive quantities.|एक साथ कई उत्पाद जोड़ें। मात्रा दर्ज करने के लिए फिर स्टॉक CSV आयात करें।
Product name and GST rate are required. Fill in the barcode and pack sizes where applicable. Keep barcode cells as Text in Excel.|उत्पाद का नाम और GST दर ज़रूरी हैं। जहाँ लागू हो बारकोड और पैक का आकार भरें। Excel में बारकोड कॉलम को Text रखें।
Use an existing supplier name or ID and an existing product name, barcode or ID. Dates can be YYYY-MM-DD or DD/MM/YYYY. For expiry, use YYYY-MM or MM/YYYY. Enter payment details once per bill.|मौजूदा सप्लायर का नाम या आईडी और उत्पाद का नाम, बारकोड या आईडी भरें। बिल की तारीख YYYY-MM-DD या DD/MM/YYYY और एक्सपायरी YYYY-MM या MM/YYYY में दें। हर बिल का भुगतान एक बार भरें।
Remove focused row|चुनी हुई पंक्ति हटाएँ
Focus a row before removing it.|हटाने से पहले पंक्ति के किसी फ़ील्ड पर जाएँ।
Keep at least one row.|कम से कम एक पंक्ति रखें।
Add entry row|एंट्री में पंक्ति जोड़ें
Remove focused entry row|चुनी हुई एंट्री पंक्ति हटाएँ
Save product or stock entry|उत्पाद या स्टॉक एंट्री सहेजें
Product & stock entry|उत्पाद और स्टॉक एंट्री
Navigation|पेज खोलने के शॉर्टकट
Common actions|आम काम
Focus a shortcut box and press a function key or Ctrl / Alt combination. Press Delete on its own to clear it.|शॉर्टकट बॉक्स चुनकर फ़ंक्शन कुंजी या Ctrl / Alt के साथ कुंजी दबाएँ। हटाने के लिए सिर्फ़ Delete दबाएँ।
Store profile|स्टोर की जानकारी
Invoice & tax|बिल और टैक्स
App version|ऐप वर्ज़न
Print preview|प्रिंट पूर्वावलोकन
Save PDF|PDF सहेजें
PDF saved successfully.|PDF सहेज दी गई है।
Invalid invoice paper size.|बिल के काग़ज़ का आकार सही नहीं है।
Save current form|मौजूदा फ़ॉर्म सहेजें
Search, records & printing|खोज, रिकॉर्ड और प्रिंट
Search this page|इस पेज में खोजें
Previous results page|पिछला परिणाम पेज
Next results page|अगला परिणाम पेज
Edit focused record|चुना हुआ रिकॉर्ड बदलें
View focused record|चुना हुआ रिकॉर्ड देखें
Pay focused account|चुने हुए खाते का भुगतान करें
Close current dialog or entry|मौजूदा विंडो या एंट्री बंद करें
Print invoice or return|बिल या वापसी प्रिंट करें
Save invoice or return as PDF|बिल या वापसी की PDF सहेजें
Label Print|लेबल प्रिंट
Design and print product labels.|उत्पादों के लेबल बनाएँ और प्रिंट करें।
Open label printing|लेबल प्रिंट खोलें
Label design|लेबल डिज़ाइन
Label preview|लेबल का पूर्वावलोकन
Custom label|अपना लेबल
Codes to print|प्रिंट करने वाले कोड
Barcode and QR code|बारकोड और क्यूआर कोड
QR code|क्यूआर कोड
Barcode override (optional)|दूसरा बारकोड (वैकल्पिक)
Uses the saved product barcode|खाली छोड़ने पर उत्पाद का सहेजा हुआ बारकोड
QR content (optional)|क्यूआर की जानकारी (वैकल्पिक)
Uses the barcode value if blank|खाली छोड़ने पर बारकोड की जानकारी
Extra label text (optional)|लेबल पर अतिरिक्त जानकारी (वैकल्पिक)
Barcode number|बारकोड नंबर
Paper & label size|कागज़ और लेबल का आकार
Paper|कागज़
A4 sheet|A4 शीट
80 mm roll|80 मिमी रोल
Custom paper|अपने आकार का कागज़
Paper width (mm)|कागज़ की चौड़ाई (मिमी)
Paper height (mm)|कागज़ की ऊँचाई (मिमी)
Label width (mm)|लेबल की चौड़ाई (मिमी)
Label height (mm)|लेबल की ऊँचाई (मिमी)
Paper margin (mm)|कागज़ का किनारा (मिमी)
Label gap (mm)|लेबलों के बीच दूरी (मिमी)
Copies|प्रतियाँ
Save label design|लेबल डिज़ाइन सहेजें
Label design saved.|लेबल डिज़ाइन सहेज लिया गया।
Print labels|लेबल प्रिंट करें
Save label PDF|लेबल की पीडीएफ़ सहेजें
Use paper from 25–330 mm wide and 15–1000 mm high.|25–330 मिमी चौड़ा और 15–1000 मिमी ऊँचा कागज़ चुनें।
Use labels at least 20 mm wide and 12 mm high.|लेबल कम से कम 20 मिमी चौड़ा और 12 मिमी ऊँचा रखें।
Check the paper margin and label gap.|कागज़ का किनारा और लेबलों की दूरी जाँचें।
Print between 1 and 250 labels at a time.|एक बार में 1 से 250 लेबल प्रिंट करें।
The label does not fit. Check the paper size and margins.|लेबल फिट नहीं हो रहा। कागज़ का आकार और किनारे जाँचें।
Select a product with a barcode or enter the code content.|बारकोड वाला उत्पाद चुनें या कोड की जानकारी भरें।
Use a larger label or shorten the code so it can be scanned.|स्कैन के लिए बड़ा लेबल चुनें या छोटा कोड भरें।
Use 1–50 printable characters for the barcode.|बारकोड के लिए 1–50 अंग्रेज़ी अक्षर, अंक या चिह्न भरें।
Enter QR content up to 420 UTF-8 bytes.|क्यूआर की जानकारी 420 UTF-8 बाइट तक भरें।
Payment QR & bill terms|भुगतान क्यूआर और बिल की शर्तें
Show UPI payment QR on sale bills|बिक्री के बिल पर UPI भुगतान क्यूआर दिखाएँ
Customers enter the amount in their UPI app.|ग्राहक अपने UPI ऐप में रकम भरेंगे।
UPI ID|UPI आईडी
Payee name (optional)|भुगतान पाने वाले का नाम (वैकल्पिक)
Show terms on sale bills|बिक्री के बिल पर शर्तें दिखाएँ
Terms & conditions|नियम और शर्तें
Bill barcode|बिल का बारकोड
UPI payment QR|UPI भुगतान क्यूआर
Scan to pay via UPI|UPI से भुगतान करने के लिए स्कैन करें
Merchant UPI · Paid at billing|दुकान का UPI · बिल बनाते समय भुगतान हुआ
Enter a valid UPI ID, such as shop@bank.|सही UPI आईडी भरें, जैसे shop@bank।
Use a shorter UPI payee name.|भुगतान पाने वाले का छोटा नाम भरें।
UPI payee name cannot exceed 100 characters.|भुगतान पाने वाले का नाम 100 अक्षरों तक रखें।
Bill terms cannot exceed 2000 characters.|बिल की शर्तें 2000 अक्षरों तक रखें।
Enter the terms to print on bills.|बिल पर प्रिंट होने वाली शर्तें भरें।
Original invoice · scan or search|मूल बिल · स्कैन करें या खोजें
Scan bill barcode or search number, name or mobile|बिल स्कैन करें या नंबर, नाम या मोबाइल से खोजें
Scan bill barcode or search purchase, supplier bill or vendor|बिल स्कैन करें या खरीद नंबर, सप्लायर का बिल या नाम खोजें
PURCHASE RECORD|खरीद रिकॉर्ड
Purchase invoice not found.|खरीद का बिल नहीं मिला।
Barcode source|बारकोड का स्रोत
Repeat the same barcode|एक ही बारकोड दोहराएँ
Generate a barcode series|बारकोड की सीरीज़ बनाएँ
Barcode series|बारकोड की सीरीज़
Labels to print|प्रिंट करने वाले लेबल
Series prefix (optional)|सीरीज़ की शुरुआत में अक्षर (वैकल्पिक)
First serial number|पहला क्रमांक
Copies per barcode|हर बारकोड की प्रतियाँ
Series codes are for printing. Product barcodes for POS are managed in Products & stock.|सीरीज़ वाले कोड प्रिंट के लिए हैं। बिलिंग के उत्पाद बारकोड उत्पाद एवं स्टॉक में सेट करें।
Quantity on label|लेबल पर मात्रा
Units shown on each label|हर लेबल पर लिखी इकाइयाँ
Label printer media|लेबल प्रिंटर का रोल
Label size preset|लेबल का तैयार आकार
Custom size|अपना आकार
Roll type|रोल का प्रकार
Die-cut / gap roll|कटे लेबल वाला गैप रोल
Black-mark roll|काले निशान वाला रोल
Continuous roll|लगातार चलने वाला रोल
Roll width (mm)|रोल की चौड़ाई (मिमी)
Label length (mm)|लेबल की लंबाई (मिमी)
Labels across|एक पंक्ति में लेबल
Side margin (mm)|किनारे की जगह (मिमी)
Gap across (mm)|बगल के लेबलों की दूरी (मिमी)
Cut length (mm)|कटाई की लंबाई (मिमी)
Gap down (mm)|पंक्तियों के बीच दूरी (मिमी)
50 × 25 mm · 2 across|50 × 25 मिमी · एक पंक्ति में 2
Brother DK · 62 mm continuous|Brother DK · 62 मिमी लगातार रोल
Use the cut length and media width configured in the printer driver.|प्रिंटर ड्राइवर में सेट की गई कटाई की लंबाई और रोल की चौड़ाई भरें।
Set the same roll size and gap or black-mark sensing in the printer driver. Each page prints one row across the roll.|प्रिंटर ड्राइवर में यही रोल आकार और गैप या काले निशान की पहचान सेट करें। हर प्रिंट पेज रोल की एक पंक्ति है।
Add to bulk job|बल्क प्रिंट में जोड़ें
Bulk label job|बल्क लेबल प्रिंट
Print uses the items in this list.|इस सूची के लेबल एक साथ प्रिंट होंगे।
Print page|प्रिंट पेज
Print pages|प्रिंट पेज
Upload a store logo in Store settings to include it on labels.|लेबल पर लोगो लगाने के लिए दुकान की सेटिंग्स में लोगो अपलोड करें।
Label printer|लेबल प्रिंटर
Choose in Windows print dialog|Windows प्रिंट विंडो में चुनें
Preparing label job…|लेबल प्रिंट तैयार हो रहा है…
Choose an active product for this label.|इस लेबल के लिए सक्रिय उत्पाद चुनें।
Enter 1–1000000 units per label.|प्रति लेबल 1 से 1000000 इकाइयाँ भरें।
Use label media from 20–330 mm wide and 12–1000 mm long.|20–330 मिमी चौड़ा और 12–1000 मिमी लंबा लेबल मीडिया इस्तेमाल करें।
Print between 1 and 500 labels at a time.|एक बार में 1 से 500 लेबल प्रिंट करें।
Enter 1–18 digits for the first serial number.|पहले क्रमांक के लिए 1 से 18 अंक भरें।
Use up to 30 letters, digits, dots, dashes or underscores for the series prefix.|सीरीज़ के शुरू में अधिकतम 30 अक्षर, अंक, बिंदु, डैश या अंडरस्कोर भरें।
Copies per barcode must be between 1 and the labels to print.|हर बारकोड की प्रतियाँ 1 और कुल लेबल की संख्या के बीच रखें।
The selected label printer is unavailable. Choose another printer.|चुना हुआ लेबल प्रिंटर उपलब्ध नहीं है। दूसरा प्रिंटर चुनें।
Invalid label design.|लेबल डिज़ाइन सही नहीं है।
`;const hi=Object.fromEntries(pairs.trim().split('\n').map(line=>{const at=line.indexOf('|');return [line.slice(0,at),line.slice(at+1)];}));if(typeof module==='object'&&module.exports)module.exports=hi;else root.PharmaHindi=hi;})(typeof window==='object'?window:globalThis);
