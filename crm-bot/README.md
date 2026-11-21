# CRM Lead Bot

Python bot aapke existing Chrome CRM tab mein Add Lead ka demo record karta hai. Batch chalne par Chrome mein current name, phone, HiLoad 2.O aur optional notes dikhte hain.

## Pehli baar

1. Chrome 144+ mein CRM ko logged in rakhein. Doosre tab mein address bar se `chrome://inspect/#remote-debugging` kholkar **Allow remote debugging** on karein.
2. **Start-CRM-Bot.cmd** double-click karein. Pehli baar launcher Python environment mein Playwright install karta hai. Chrome connection popup mein **Allow** dabayein.
3. **CRM Lead Bot** tab mein apna already-open CRM tab chun kar **Select tab** dabayein. Asli CRM tab ke Leads page par jaayein, jahan se aap normally Add Lead kholte hain.
4. Bot tab par **Teach one entry** dabayein. CRM mein Add Lead kholein. Apni next real lead ka name aur phone bharein aur vehicle mein `HiLoad 2.O` select karein. CRM ke notes field mein us lead ki notes likhein. Baaki fields jaise aap har lead ke liye bharte hain, waise bharein. Bot name, phone aur notes fields ko unke labels aur identifiers se map karta hai.
5. CRM screen par bot ka **Mark Save** dabayein aur phir CRM ka Save button click karein. Demo is click ko record karta hai aur submit se pehle rokta hai. Agle batch mein ye demo reuse kar sakte hain.

## Batch chalana

1. **Batch settings** mein **Lead Channel** aur **Product Type** select karein. BTL Activity ke liye **Activity Type** bhi chunein. **Vehicle usage** mein Average Load, Average Range aur Segment set kar sakte hain; **Address** mein 6-digit Pincode aur CRM ke exact City/State names daalein. Har selected lead mein ye settings apply hongi. Optional fields blank hon to recorded demo ki values rehti hain. Invalid ya unconfirmed dropdown par bot Save se pehle rukta hai.
2. **Digital data paste karein** mein naya text paste karte hi purani draft table reset hokar nayi list load hoti hai. Haath se typed text ko **Nayi list load karein** se load kar sakte hain. Name aur phone kaafi hain. Notes optional hain. Excel se copied rows, tabs, spaced phone numbers aur +91 numbers supported hain. Product batch setting se liya jayega.
3. Photo ke liye **Photo upload** se PNG, JPG, WEBP ya BMP choose karein. Handwriting ke liye **Handwritten / faint photo · Local AI** aur printed text ke liye **Printed text · Windows OCR** select karke **Photos scan karein** dabayein. Multiple photos supported hain, har photo 15 MB tak ho sakti hai. Photo isi computer par process hoti hai. API key ki zarurat nahi hai. Local AI ke model pehli baar download hote hain, uske baad saved models se offline scan ho sakta hai.
4. **Review aur edit** table mein names, phone aur notes correct karein. Photo rows shuru mein unselected hoti hain. Photo se match karne ke baad checkbox select karein. **Valid rows select karein** saari valid rows select karke verified mark karta hai. Invalid selected rows batch ko rokti hain. Extra row add aur remove kar sakte hain.
5. **Preview first selected lead** se pehli selected row CRM mein fill karke dekh sakte hain. Naye batch settings ke saath pehle preview check karein. Preview Save click nahi karta.
6. CRM mein successful save ke baad dikhne wala exact text daalein aur **Start CRM entry** dabayein. Chrome mein current lead aur progress dikhega. **Stop batch** se next save rok sakte hain.
7. Save ki confirmation na mile to batch rukta hai. CRM mein phone number search karein aur bot tab mein **Lead CRM mein mili** ya **Lead CRM mein nahi mili** select karein. Phir batch dobara chala sakte hain.

Table edits aur batch settings browser ke local draft mein save hote hain. Photo previews current session tak available rehti hain. OCR ki temporary image scan ke baad remove hoti hai.

Digital paste purani draft replace karta hai. Nayi list ke andar exact repeats skip hote hain. Photo scan se rows current table mein judti hain aur exact repeats skip hote hain. Purani draft mein repeated selected rows hon to batch pehli valid copy process karke repeats skip karta hai. **Repeated rows hataayein** button se table ki exact copies clean kar sakte hain. Same phone par alag name ya notes hon to dono versions preserve hote hain. Unmein se correct row select karein. CRM save confirmation ke baad ledger mein saved phone ka record rehta hai, jo rerun par duplicate CRM entry rokta hai.

Handwritten scan local RapidOCR model, background normalization aur contrast-enhanced second pass use karta hai. Detected phone area crop karke enlarge hota hai. Names aur numbers ke columns page ke slant ke according group hote hain. Handwriting mein characters aur digits galat ya incomplete padh sakte hain. Har scanned name aur number original photo se verify karein. **Enhanced photo zoom** se processed photo ko bada karke dekh sakte hain. Zero complete phone candidates par interface scan ko successful nahi batata aur photo retry ke liye available rehti hai. Agar rows mix hon, **Scanned text dekhein / correct karein** mein har lead ek line par karke rows dobara import kar sakte hain.

Same CRM site par bot se confirmed phone dobara submit nahi hoga. Demo aur save status locally `.local` mein store hote hain. Naya form layout aaye to demo dobara record karein.

Demo same-tab, same-site form flows ke liye hai. CRM mein form top-level page par ho aur text fields, standard dropdowns ya clickable options use kare. Auto-save forms, separate tabs, iframe forms aur alag confirmation dialogs ke liye workflow ko CRM ke hisaab se adapt karna padega.

[Chrome existing-session setup](https://developer.chrome.com/docs/devtools/agents/get-started/configuration/#connect-to-an-existing-browser-session)

[Windows local OCR](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr.ocrengine)

[RapidOCR local recognition](https://rapidai.github.io/RapidOCRDocs/main/en/install_usage/rapidocr/install/)
