# Case Study-ის ჩატვირთვა

- ძველ გრაფიკულ ტურში მოსამზადებელი დიალოგი გვერდს გაუმჭვირვალე ფენით ფარავდა.
- Grid-ის ილუსტრაციის ჩატვირთვისას iframe-ში ფენების Canvas-ები ერთ ციკლში იხატებოდა. ეს და სურათების დეკოდირება თან ახლდა ყველაზე დიდ შეფერხებას.
- About-ზე Spotlight ან Layers პირველივე კადრში ჩანს. გვერდის ბოლო გამოსახულება წაკითხვად რჩება 10 px blur-ისა და გამჭვირვალე ფენის ქვეშ.
- ფრეიმის, ფონტების, დეკოდირების, WebGL ატვირთვებისა და დემოს handshake-ის დასრულება რეალურ პროგრესს ამოძრავებს. ხანგრძლივ ჩატვირთვას აქვს Continue და Cancel, ჩავარდნას აქვს Retry და Close.
- Escape და Cancel აბრუნებს ფოკუსს და წყვეტს მომზადებას. Reduced Motion აჩვენებს სტატუსსა და პროგრესს მოძრაობის გარეშე.

## ფერები და კადრები

| პროექტი | დიზაინი | მანიფესტის ფერი | 25% | 60% | 100% |
|---|---|---|---|---|---|
| Tsero | Spotlight · ტელეფონი | `#FF3316` | [25](evidence/loaders/tsero-025.jpg) | [60](evidence/loaders/tsero-060.jpg) | [100](evidence/loaders/tsero-100.jpg) |
| MeeTab | Spotlight · ტაბლეტი | `#FA6E5F` | [25](evidence/loaders/jbl-025.jpg) | [60](evidence/loaders/jbl-060.jpg) | [100](evidence/loaders/jbl-100.jpg) |
| JBL | Layers · 4 | `#0E89E6` | [25](evidence/loaders/jbl-artwork-025.jpg) | [60](evidence/loaders/jbl-artwork-060.jpg) | [100](evidence/loaders/jbl-artwork-100.jpg) |
| Tom Ford | Layers · 4 | `#A88554` | [25](evidence/loaders/tomford-025.jpg) | [60](evidence/loaders/tomford-060.jpg) | [100](evidence/loaders/tomford-100.jpg) |
| Earth Hour | Layers · 4 | `#AD94D9` | [25](evidence/loaders/earthhour-025.jpg) | [60](evidence/loaders/earthhour-060.jpg) | [100](evidence/loaders/earthhour-100.jpg) |

MeeTab-ის ფერი მისი არსებული ინტერფეისიდან და შოურუმის პროექტის მონაცემებიდანაა. MeeTab-ის About ამზადებს არსებული დეტალების პანელსა და მის ვიზუალს. დემოს handshake წეროს About-ის ნაწილია. გრაფიკულ მანიფესტებში `frame.color` ლოადერის ფერია, ხოლო უკვე დამტკიცებული სცენის ჩარჩოები `frame.presentationColor`-ით ინარჩუნებს ნეიტრალურ ფერს. თუ მომავალ ნამუშევარს ფერი აკლია, ლოადერი სურათიდან გამოყოფს გაჯერებულ დომინანტურ ფერს და სიკაშკაშეს 3:1 კონტრასტისთვის ასწორებს.

[ხუთი პალიტრა](evidence/loaders/contact-sheet.jpg) · [მობილური](evidence/loaders/mobile-no-preference.jpg) · [Reduced Motion მობილურზე](evidence/loaders/mobile-reduce.jpg)

25%, 60% და 100% კადრები დიზაინის კონტროლირებული სურათებია. რეალური პროგრესის უკუსვლის ტესტი ცალკეა. [რეალური გახსნის შედეგები](evidence/loaders/browser.json)

## შემოწმება

| ტესტი | შედეგი |
|---|---|
| Chromium 390×844, ხუთივე About | პირველი განახლების კადრზე ლოადერი, საიტის უცვლელი ხილვადობა დატვირთვისას, ზრდადი პროცენტი, შესაბამისი საბოლოო ეკრანი. PASS |
| სწრაფი ორმაგი დაჭერა, Escape, Cancel, დაბლოკილი steps.json, Retry, 8-წამიანი შეფერხება და Continue | PASS |
| JBL 3D, პროგრამული WebGL | ფენების გახსნა, კამერისა და ფოკუსის აღდგენა, GPU რესურსების დაბრუნება. PASS |
| Tsero 3D, პროგრამული WebGL | 19 ნაბიჯი, გეომეტრია, Finish და Escape. PASS |
| ერთეულოვანი ტესტები | 6/6. PASS |
| ფიზიკური ტელეფონები | NOT RUN |

[3D გრაფიკული ტესტი](evidence/loaders/graphic-showroom.json) · [წეროს 3D ტესტი](evidence/loaders/tsero-showroom.json)

JBL-ის საწყისი ილუსტრაცია ჩაიტვირთება პიქსელურად იდენტური lossless WebP-ით. ორივე ფაილი 2480×3508-ია. ტრანსფერი შემცირდა 3,158,993-დან 1,979,978 ბაიტამდე. ორიგინალის ბმული PNG-ზეა.

## გახსნის დრო და გრძელი დავალებები

Headless Chromium, 390×844, 4× CPU შენელება, CDP ქეშის გამორთვით, 150 ms latency, 200 KB/s ჩამოტვირთვა და 96 KB/s ატვირთვა. თითო ნიმუში სუფთა კონტექსტში. დრო ითვლება About-ზე დაჭერიდან ინტერაქტიულ ეკრანამდე. ახალ ვერსიაში შედის ხილული აქტივების მზადყოფნა და cross-fade. „პირველი კადრი“ ამოწმებს ახალი ლოადერის არსებობას დაწკაპების შემდეგ პირველ requestAnimationFrame-ზე.

| პროექტი | გახსნა მანამდე → შემდეგ | >50 ms დავალებების რაოდენობა | ყველაზე გრძელი დავალება | ტრასა |
|---|---|---|---|---|
| JBL | 12266 → 17480 ms | 2 → 4 | 944 ms → 329 ms | [მანამდე](evidence/loaders/before-jbl-artwork.trace.json.gz) · [შემდეგ](evidence/loaders/after-jbl-artwork.trace.json.gz) |
| Tsero | 2737 → 10381 ms | 0 → 5 | — → 159 ms | [მანამდე](evidence/loaders/before-tsero.trace.json.gz) · [შემდეგ](evidence/loaders/after-tsero.trace.json.gz) |

ორივე პროექტზე ლოადერი პირველ კადრზე გამოჩნდა. 50 ms-ის მკაცრი ზღვარი ამ პირობებში **ვერ დაკმაყოფილდა**. JBL-ის ყველაზე გრძელი დავალება შემცირდა, თუმცა სრულ გახსნამდე მოცდა ორივე პროექტზე გაიზარდა. ახალ ვერსიაში ლოადერი ელოდება იმ ვიზუალურ რესურსებსაც, რომლებიც მანამდე ტურის გამოჩენის შემდეგ მზადდებოდა. გრაფიკული ფენების ხაზები ჯგუფებად იხატება, ტექსტურები თითო-თითოდ იტვირთება, ფონური ეფექტები კი ინარჩუნებს ბოლო კადრს loader-ის ქვეშ.

წეროს ოთხივე შრიფტი დაკომპრესდა WOFF2-ში. გლიფების კონტურები, სიმბოლოების რუკა და სიგანის მეტრიკა ზუსტად ემთხვევა TTF ვერსიას. საერთო ზომა 1,369,144-დან 465,440 ბაიტამდე შემცირდა.

[გაზომვების მონაცემები](evidence/loaders/performance.json) · [გრაფიკული ჩარჩოების Chromium/WebKit რეგრესია](evidence/loaders/frame-quality.json)

რეპროდუქცია: `python3 tests/case-study/loader_browser.py` და `python3 tests/case-study/loader_performance.py <baseline-worktree> <evidence-dir>`.

## ფაილები

- `CHANGELOG.md`
- `case-studies/app/tour.mjs`
- `case-studies/config.json`
- `case-studies/earthhour-preview.html`
- `case-studies/jbl-preview.html`
- `case-studies/projects/earthhour/manifest.json`
- `case-studies/projects/jbl-artwork/assets/web/original.webp`
- `case-studies/projects/jbl-artwork/manifest.json`
- `case-studies/projects/meetab/device.json`
- `case-studies/projects/tomford/manifest.json`
- `case-studies/projects/tsero/device.json`
- `case-studies/shared/entry.mjs`
- `case-studies/shared/frame-style.mjs`
- `case-studies/shared/loader.mjs`
- `case-studies/shared/loading-work.mjs`
- `case-studies/shared/reference.mjs`
- `case-studies/shared/webgl-layers.mjs`
- `case-studies/tomford-preview.html`
- `css/app-case-study.css`
- `css/case-study-entry.css`
- `css/case-study-loader.css`
- `js/constellation.js`
- `projects.html`
- `showroom/showroom.js`
- `showroom/tsero/assets/fonts/inter_bold.woff2`
- `showroom/tsero/assets/fonts/inter_medium.woff2`
- `showroom/tsero/assets/fonts/inter_regular.woff2`
- `showroom/tsero/assets/fonts/inter_semibold.woff2`
- `showroom/tsero/demo.js`
- `showroom/tsero/index.html`
- `showroom/tsero/presentation.js`
- `showroom/tsero/styles.css`
- `tests/artifacts/source-sha256.json`
- `tests/case-study/frame_quality_browser.py`
- `tests/case-study/loader_browser.py`
- `tests/case-study/loader_performance.py`
- `docs/case-study/LOADER_REPORT.md` და `docs/case-study/evidence/loaders/`


## დაბრუნება

საწყისი ვერსიაა `09f4687`. თუ ეს ცვლილება გამოქვეყნდება და მისი დაბრუნება გახდება საჭირო, გამოშვების merge commit გააუქმე `git revert -m 1 <merge-sha>`-ით. სამუშაო ბრენჩია `feat/case-study-loaders`.
