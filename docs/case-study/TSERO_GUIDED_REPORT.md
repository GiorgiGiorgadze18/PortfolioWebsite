# წერო — მართვადი Case Study

- წეროს About ხსნის 19-ნაბიჯიან ტურს Grid-სა და 3D შოურუმში, კლავიატურით, წერტილებით და Previous/Next ღილაკებით.
- ტური იმავე აპის ეკრანებს, რაოდენობის ფანჯარას, swipe ჟესტს და კურიერის პანელს იყენებს.
- განათებული არეები მიჰყვება ელემენტების ზომებს, კუთხეებსა და აპის შიდა სქროლს.
- Finish და Escape აბრუნებს ვიზიტორს იმავე პროექტსა და საწყის ფოკუსზე.
- წეროს ტური სამუშაო ბრენჩის პრევიუშია ხელმისაწვდომი.

## აპთან კავშირი და მონაცემები

არჩეულია ცალკე იმავე origin-ის ადაპტერი, რომელიც `?presentation=1` რეჟიმში იტვირთება. ადაპტერი აპში აგზავნის იმავე Pointer და Click მოვლენებს და კითხულობს ეკრანის რეალურ DOM-ს. `DECISIONS.md` აღწერს კონტრაქტს და არჩევანის მიზეზს. შოურუმში ჩარჩო არსებული 3D ტელეფონის ფრონტალური კადრია, აპი კი ცოცხლად მუშაობს მის ეკრანზე. Grid-ში გამოიყენება CSS ჩარჩო და იგივე დემო. HUD-ის სტეპერი და განათება საერთო მოდულებია. ახალი ტურის მონაცემებია `steps.json` და `device.json`. MeeTab-ის დემოს ამ კონტრაქტის მხარდაჭერა მომავალ ინტეგრაციაში დასჭირდება.

| ნაწილი | დემოში გამოყენებული წყარო |
|---|---|
| რესტორანი | პირველი ბარათი, Restaurant Ori Tona |
| კერძი | Acharuli Khachapuri, `ori-acharuli`, ერთი ცალი |
| დამატება | მე-7 ნაბიჯზე „+“ ხსნის რაოდენობის ფანჯარას. Next ინახავს ერთ ცალს აპის საკუთარი ღილაკით |
| მარშრუტები | `home → restaurant → cart → payment → order → profile → home` |
| თვალყურის დევნება | ადგილობრივი საცდელი შეკვეთა გადახდის ეტაპის შემდეგ |
| პროფილი | Manage Account, Order History, Addresses, Favorites, My Promocodes, Sign out |

გრაფიკული Case Study-ები უკვე Previous/Next კონტროლებით იმართება. მათი ძირითადი პროგრესი სქროლზე მიბმული არ არის. მათთვის არსებული Previous/Next კონტროლების დატოვება იმავე ნავიგაციის მოდელს ინარჩუნებს.

## შეცვლილი ფაილები

| ნაწილი | ფაილები |
|---|---|
| საერთო სტეპერი, განათება და ტელეფონის კადრი | `case-studies/app/tour.mjs`, `case-studies/app/spotlight.mjs`, `case-studies/app/device-model.mjs`, `css/app-case-study.css` |
| წეროს ტურის მონაცემები | `case-studies/projects/tsero/steps.json`, `case-studies/projects/tsero/device.json` |
| About და შოურუმი | `case-studies/config.json`, `case-studies/shared/entry.mjs`, `projects.html`, `showroom/showroom.js` |
| რეალური დემო | `showroom/tsero/presentation.js`, `showroom/tsero/demo.js`, `showroom/tsero/index.html` |
| ტესტები და მტკიცებულებები | `tests/case-study/tsero_tour_browser.py`, `tests/case-study/tsero_regression_browser.py`, `tests/artifacts/source-sha256.json`, `docs/case-study/evidence/tsero/` |
| ჩანაწერები | `CHANGELOG.md`, `docs/case-study/CLAIMS_LEDGER.json`, `docs/case-study/DECISIONS.md`, `docs/case-study/HANDOFF.md`, `docs/case-study/PROGRESS.md`, `docs/case-study/TEST_REPORT.md`, `docs/case-study/TSERO_GUIDED_REPORT.md` |

## პრევიუ და დაბრუნება

რეპოზიტორიის საქაღალდეში გაუშვი `python3 -m http.server 8080`. შემდეგ გახსენი [3D პრევიუ](http://localhost:8080/projects.html?view=3d&appStudy=tsero) ან [Grid პრევიუ](http://localhost:8080/projects.html?view=grid&appStudy=tsero) და წეროზე აირჩიე About. სამუშაო ბრენჩია `feat/case-study-phase4-earth`. საწყისი წერტილია `2c899e1`. ტურის გამოსართავად გამოიყენე `git revert 8307c18 3325ba3 5b1219d ef73dfb`. ტესტების ანგარიშის კომიტი შეგიძლია ისტორიაში დატოვო.

## ტესტირება და სქრინშოტები

Playwright-ის შემოწმება ადარებს ჩარჩოს პოზიციასა და რადიუსებს აპის DOM-ს 2 CSS პიქსელის დაშვებით. Previous-ზე ცალკე მოწმდება აპის სრული მდგომარეობა და ტელეფონის შიგნით პიქსელების ზუსტი იდენტურობა. 3D შოურუმის ტესტი Chromium-ის პროგრამულ WebGL-ზეა. მობილური შედეგები ემულაციაზეა მიღებული.

| ნაბიჯი | განათება და აპის მდგომარეობა | უკან დაბრუნების პიქსელები | სქრინშოტები |
|---|---|---|---|
| 01 · Welcome to Tsero | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/01.png) · [Mobile Grid](evidence/tsero/mobile/01.png) · [3D შოურუმი](evidence/tsero/showroom/01.png) |
| 02 · Home page | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/02.png) · [Mobile Grid](evidence/tsero/mobile/02.png) · [3D შოურუმი](evidence/tsero/showroom/02.png) |
| 03 · Navigation bar | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/03.png) · [Mobile Grid](evidence/tsero/mobile/03.png) · [3D შოურუმი](evidence/tsero/showroom/03.png) |
| 04 · Search and filters | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/04.png) · [Mobile Grid](evidence/tsero/mobile/04.png) · [3D შოურუმი](evidence/tsero/showroom/04.png) |
| 05 · Popular restaurants | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/05.png) · [Mobile Grid](evidence/tsero/mobile/05.png) · [3D შოურუმი](evidence/tsero/showroom/05.png) |
| 06 · Restaurant page | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/06.png) · [Mobile Grid](evidence/tsero/mobile/06.png) · [3D შოურუმი](evidence/tsero/showroom/06.png) |
| 07 · Choose a product | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ < 0.00005), Mobile Grid PASS, 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/07.png) · [Mobile Grid](evidence/tsero/mobile/07.png) · [3D შოურუმი](evidence/tsero/showroom/07.png) |
| 08 · Cart page | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ < 0.00005), Mobile Grid PASS, 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/08.png) · [Mobile Grid](evidence/tsero/mobile/08.png) · [3D შოურუმი](evidence/tsero/showroom/08.png) |
| 09 · Swipe to buy | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/09.png) · [Mobile Grid](evidence/tsero/mobile/09.png) · [3D შოურუმი](evidence/tsero/showroom/09.png) |
| 10 · Purchase page | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ < 0.00005), Mobile Grid FAIL (Δ < 0.00005), 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/10.png) · [Mobile Grid](evidence/tsero/mobile/10.png) · [3D შოურუმი](evidence/tsero/showroom/10.png) |
| 11 · Delivery address | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ < 0.00005), Mobile Grid FAIL (Δ < 0.00005), 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/11.png) · [Mobile Grid](evidence/tsero/mobile/11.png) · [3D შოურუმი](evidence/tsero/showroom/11.png) |
| 12 · Payment options | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ < 0.00005), Mobile Grid FAIL (Δ < 0.00005), 3D შოურუმი FAIL (Δ < 0.00005) | [Desktop Grid](evidence/tsero/desktop/12.png) · [Mobile Grid](evidence/tsero/mobile/12.png) · [3D შოურუმი](evidence/tsero/showroom/12.png) |
| 13 · Tracking page | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/13.png) · [Mobile Grid](evidence/tsero/mobile/13.png) · [3D შოურუმი](evidence/tsero/showroom/13.png) |
| 14 · Delivery details | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ 0.0004), Mobile Grid FAIL (Δ < 0.00005), 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/14.png) · [Mobile Grid](evidence/tsero/mobile/14.png) · [3D შოურუმი](evidence/tsero/showroom/14.png) |
| 15 · Profile page | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ 0.0003), Mobile Grid FAIL (Δ 0.0004), 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/15.png) · [Mobile Grid](evidence/tsero/mobile/15.png) · [3D შოურუმი](evidence/tsero/showroom/15.png) |
| 16 · Profile photo | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ 0.0001), Mobile Grid FAIL (Δ 0.0001), 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/16.png) · [Mobile Grid](evidence/tsero/mobile/16.png) · [3D შოურუმი](evidence/tsero/showroom/16.png) |
| 17 · Change your name | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ 0.0001), Mobile Grid FAIL (Δ 0.0001), 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/17.png) · [Mobile Grid](evidence/tsero/mobile/17.png) · [3D შოურუმი](evidence/tsero/showroom/17.png) |
| 18 · More profile settings | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | Desktop Grid FAIL (Δ 0.0003), Mobile Grid FAIL (Δ 0.0004), 3D შოურუმი PASS | [Desktop Grid](evidence/tsero/desktop/18.png) · [Mobile Grid](evidence/tsero/mobile/18.png) · [3D შოურუმი](evidence/tsero/showroom/18.png) |
| 19 · That’s Tsero | Desktop Grid PASS, Mobile Grid PASS, 3D შოურუმი PASS | — | [Desktop Grid](evidence/tsero/desktop/19.png) · [Mobile Grid](evidence/tsero/mobile/19.png) · [3D შოურუმი](evidence/tsero/showroom/19.png) |

სამივე რეჟიმში ეკრანის მდგომარეობა და განათების გეომეტრია 19-ვე ნაბიჯზე დაემთხვა. Previous-ზე 29/54 კადრი პიქსელამდე იდენტურია. დანარჩენებში მაქსიმალური საშუალო სხვაობაა 0.0004 0–255 სკალაზე. Δ არის მთელ ტელეფონის ეკრანზე საშუალო სხვაობა 0–255 სკალაზე. FAIL-ის დეტალური სურათები შესაბამის საქაღალდეში `-diff.png` სუფიქსითაა.

| ტესტი | შედეგი | სტატუსი |
|---|---|---|
| არსებული Case Study-ს ერთეულოვანი ტესტები | `node --test tests/case-study/*.test.mjs`, 6/6 | PASS |
| დემო ტურის რეჟიმის გარეთ | Home, რაოდენობის ფანჯარა და swipe-ის შემდეგ Checkout. მაქსიმალური ფერის არხის სხვაობა 0 | PASS |
| WebKit 390×844 | 19 ნაბიჯი, სწორი მარშრუტები და ფოკუსი Finish-ის შემდეგ | PASS |
| მობილური Touch და Reduced Motion | Preview flag-ის შემოწმება, მე-12 ნაბიჯზე გადასვლა, 320×740, 844×390 და 390×844 ზომები, დახურვა | PASS |
| ისრის წვერი მე-7 ნაბიჯზე | ორივე ღერძზე ±2 CSS პიქსელი 1440×900 და 390×844 Grid-ზე | PASS |
| გრაფიკული ნამუშევრები Grid-ში | JBL, Tom Ford და Earth Hour. Next, Previous, Quit და ფოკუსი | PASS |
| ფიზიკური მოწყობილობები | განხილულია Playwright-ის ემულაცია და პროგრამული WebGL | NOT RUN |
| ყველა მიმართულებით წერტილებით გადახტომა | 342 მიმართულება, Reduced Motion | PASS |
| Desktop Grid 1440×900 | კლავიატურა, 5 სწრაფი Next, Finish/Escape, ფოკუსი. აკრძალული მოთხოვნები 0 და კონსოლის შეცდომები 0 | PASS |
| Mobile Grid 390×844 | კლავიატურა, 5 სწრაფი Next, Finish/Escape, ფოკუსი. აკრძალული მოთხოვნები 0 და კონსოლის შეცდომები 0 | PASS |
| 3D შოურუმი 390×844 | კლავიატურა, 5 სწრაფი Next, Finish/Escape, ფოკუსი. აკრძალული მოთხოვნები 0 და კონსოლის შეცდომები 0 | PASS |
| 3D მდგომარეობის აღდგენა | იგივე კამერისა და არჩეული მოდელის მდგომარეობა, იგივე თაროს მხარე და About-ზე ფოკუსი | PASS |

## გახსნის დრო

ერთჯერადი ლოკალური Chromium გაზომვა სუფთა სესიებში, About-ზე დაჭერიდან კონტენტის გამოჩენამდე. ძველი ინფორმაციის ფანჯარა 297 ms, ახალი ცოცხალი ტური 1043 ms, სხვაობა +746 ms. ახალი ფანჯარა იწყებს დემოს iframe-ის ჩატვირთვას და აჩვენებს მომზადების სტატუსს.

დამოუკიდებელი დემოს შედარება მოწმობს სამ საბოლოო კადრს. ანიმაციების სრული კადრ-კადრ დროითი შედარება ცალკე არ ჩატარებულა.

[ძველი About](evidence/tsero/about-baseline.png) · [ახალი ტური](evidence/tsero/about-tour.png) · [გაზომვა](evidence/tsero/baseline.json) · [WebKit](evidence/tsero/webkit.json)

## ხელახლა შემოწმება

- `TSERO_PAIR_MATRIX=0 python3 tests/case-study/tsero_tour_browser.py` — ნაბიჯები, ჩარჩოები და სქრინშოტები Chromium-ში.
- `TSERO_TESTS=desktop TSERO_ONLY_PAIRS=1 python3 tests/case-study/tsero_tour_browser.py` — ყველა საწყისი და საბოლოო ნაბიჯის წყვილი.
- `python3 tests/case-study/tsero_regression_browser.py` — დამოუკიდებელი დემოს და გახსნის დროის შედარება საწყის კომიტთან.

ტურის მონაცემები და არჩეული დემო უკვე რეპოზიტორიაშია. გამოქვეყნების შემდეგი ნაბიჯი არის მფლობელის `publish`.
