/**
 * Sales information for the two projects offered to businesses (Tsero and MeeTab).
 * This is the only place to edit offer text, links and the sold state.
 *
 * After editing, run:   node tools/sync-projects.mjs
 * That refreshes the small offer block on the Home and Projects cards.
 * The pop-up panel reads this file directly, so it is always current.
 *
 * Every text is written twice: {en: '…', ka: '…'}. The visitor switches language with the
 * EN / ქარ control on the card or in the panel.
 *
 * Prices are not published: the site shows "Price by agreement". A value marked TODO_EDIT_ME
 * is a placeholder and is never shown; the site falls back to the neutral wording below.
 * Nothing here is a review, a client name, a rating or a usage number, and none may be added unless it is real.
 *
 * When Tsero is sold, set tsero.status to 'sold'. The card then shows "Sold" and keeps the project
 * as portfolio work, without any buttons.
 */
import {PROJECTS} from './projects.mjs';

const t = (en, ka) => ({en, ka});

export const LANGS = ['en', 'ka'];

export const OFFER_SETTINGS = {
  // The existing Contact form endpoint (Formspree). Inquiries from the panel go to the same inbox.
  inquiryEndpoint: 'https://formspree.io/f/xjgdyjka',
  // Used by the "send by email instead" fallback when the form cannot be confirmed.
  contactEmail: 'giorgi.giorgadzee.16@gmail.com',
  price: t('Price by agreement', 'ფასი შეთანხმებით'),
  deliveryFallback: t('Agreed per project', 'თანხმდება ინდივიდუალურად'),
  payment: t(
    'Payment by bank transfer. Scope, price and timing are agreed in writing before any work or handover.',
    'გადახდა საბანკო გადარიცხვით. მოცულობა, ფასი და ვადები წერილობით თანხმდება სამუშაოს ან გადაცემის დაწყებამდე.',
  ),
  privacy: t(
    'Your details are used only to reply to this inquiry and are not shared with anyone else. The form is delivered by Formspree. Sending it creates no obligation for either side.',
    'თქვენი მონაცემები გამოიყენება მხოლოდ ამ მოთხოვნაზე საპასუხოდ და არავის გადაეცემა. ფორმა იგზავნება Formspree-ის საშუალებით. გაგზავნა არცერთ მხარეს არაფერს ავალდებულებს.',
  ),
  // The first steps of "What happens next"; each offer adds its own last step.
  nextSteps: [
    t('You send this form. It is free and creates no commitment.', 'აგზავნით ამ ფორმას. ეს უფასოა და არაფერს გავალდებულებთ.'),
    t('I reply by email and we arrange a short call about your needs.', 'გიპასუხებთ ელფოსტით და შევთანხმდებით მოკლე ზარზე თქვენი საჭიროებების შესახებ.'),
    t('You receive a written proposal with scope, price and timing.', 'მიიღებთ წერილობით შეთავაზებას: მოცულობა, ფასი და ვადები.'),
  ],
};

const accentOf = id => PROJECTS.find(project => project.id === id).accent;

export const OFFERS = {
  tsero: {
    projectId: 'tsero',
    slug: 'tsero',
    name: 'Tsero',
    status: 'available', // set to 'sold' after the sale
    accent: accentOf('tsero'), // #FF3316
    badge: t('Exclusive · one owner', 'ექსკლუზიური · ერთი მფლობელი'),
    title: t('Exclusive sale', 'ექსკლუზიური გაყიდვა'),
    valueProp: t(
      'The Tsero brand, idea, design and front-end code, transferred digitally to a single buyer.',
      'Tsero-ს ბრენდი, იდეა, დიზაინი და front-end კოდი — ციფრულად, მხოლოდ ერთ მყიდველზე.',
    ),
    cta: t('Ask about buying Tsero', 'Tsero-ს შეძენა'),
    soldLine: t(
      'Tsero has been sold to a single owner. It stays here as portfolio work.',
      'Tsero გაყიდულია ერთ მფლობელზე და აქ პორტფოლიოს ნამუშევრად რჩება.',
    ),
    demo: {url: 'projects.html?view=3d&demo=tsero'},
    whatYouGet: [
      t('Exclusive transfer of the Tsero name, idea and concept, to one buyer only', 'Tsero-ს სახელის, იდეისა და კონცეფციის ექსკლუზიური გადაცემა მხოლოდ ერთ მყიდველზე'),
      t('The logo in vector formats', 'ლოგო ვექტორულ ფორმატებში'),
      t('A brand guide with colours, typography and logo use, prepared for you at handover', 'ბრენდბუქი: ფერები, შრიფტები და ლოგოს გამოყენება — მზადდება გადაცემისას'),
      t('A UI kit of the app’s screens and components, prepared for you at handover', 'UI Kit — აპლიკაციის ეკრანები და კომპონენტები — მზადდება გადაცემისას'),
      t('The front-end code of the app, as shown in the interactive demo', 'აპლიკაციის front-end კოდი, როგორც ინტერაქტიულ დემოშია'),
      t('Screens for Georgian food delivery: browsing, cart, checkout, courier tracking and profile', 'ქართული მიტანის სერვისისთვის შექმნილი ეკრანები: კატალოგი, კალათა, შეკვეთა, კურიერის ტრეკინგი და პროფილი'),
    ],
    idealFor: [
      t('Restaurant groups and entrepreneurs starting their own delivery service in Georgia', 'რესტორნების ჯგუფები და მეწარმეები, რომლებიც საქართველოში საკუთარ მიტანის სერვისს იწყებენ'),
      t('Teams that want a finished brand and front end instead of starting from zero', 'გუნდები, რომლებსაც ნულიდან დაწყების ნაცვლად მზა ბრენდი და front-end სურთ'),
    ],
    included: [
      t('After the sale Tsero is not offered to anyone else', 'გაყიდვის შემდეგ Tsero სხვას აღარ შეეთავაზება'),
      t('All files and code handed over digitally', 'ყველა ფაილი და კოდი გადაიცემა ციფრულად'),
    ],
    notIncluded: [
      t('Company registration, office, staff and day-to-day operations', 'კომპანიის რეგისტრაცია, ოფისი, თანამშრომლები და ყოველდღიური მართვა'),
      t('Backend, real payments, couriers and restaurant onboarding', 'Backend, რეალური გადახდები, კურიერები და რესტორნების ჩართვა'),
      t('App Store and Google Play publishing, and trademark registration', 'App Store-სა და Google Play-ზე განთავსება და სასაქონლო ნიშნის რეგისტრაცია'),
      t('Support after handover', 'მხარდაჭერა გადაცემის შემდეგ'),
    ],
    notes: [
      t('The demo uses placeholder restaurant photos and stock illustrations. Licensed or newly made replacements for the buyer can be agreed.', 'დემოში დროებითი ფოტოები და სტოკ ილუსტრაციებია. მყიდველისთვის ლიცენზირებული ან ახლად შექმნილი ჩანაცვლება შეთანხმებით კეთდება.'),
      t('The name and logo are the brand. Changing them is possible only as a rare exception, priced separately.', 'სახელი და ლოგო თავად ბრენდია. მათი შეცვლა შესაძლებელია მხოლოდ გამონაკლისის სახით, ცალკე ფასად.'),
    ],
    lastStep: t('Files and code are handed over once the agreement is signed and paid.', 'ფაილები და კოდი გადაიცემა შეთანხმების ხელმოწერისა და გადახდის შემდეგ.'),
    delivery: 'TODO_EDIT_ME', // e.g. {en: 'Within 2 weeks of payment', ka: '…'}
    packages: [], // one exclusive deal, no tiers
    trust: [
      t('Brand · UI/UX · front-end code', 'ბრენდი · UI/UX · front-end კოდი'),
      t('Georgian food delivery', 'ქართული მიტანის სერვისი'),
      t('Interactive demo on this site', 'ინტერაქტიული დემო ამ საიტზე'),
      t('One buyer only', 'მხოლოდ ერთი მყიდველი'),
    ],
  },

  meetab: {
    projectId: 'jbl', // MeeTab uses the id "jbl" in data/projects.mjs
    slug: 'meetab',
    name: 'MeeTab',
    status: 'available',
    accent: accentOf('jbl'), // #FA6E5F
    badge: t('For offices', 'ოფისებისთვის'),
    title: t('For your office', 'თქვენი ოფისისთვის'),
    valueProp: t(
      'A meeting-room booking app for a tablet at the door, installed on your own Google and hosting accounts.',
      'შეხვედრების ოთახის დაჯავშნის აპი კართან დამაგრებული ტაბლეტისთვის — დაყენებული თქვენს Google-ისა და ჰოსტინგის ანგარიშებზე.',
    ),
    cta: t('Get this for your office', 'დანერგე შენს ოფისში'),
    demo: {url: 'projects.html?view=3d&demo=meetab'},
    whatYouGet: [
      t('A booking screen on an Android tablet at each meeting-room door', 'დაჯავშნის ეკრანი Android ტაბლეტზე, თითოეული ოთახის კართან'),
      t('Google Calendar sync, so bookings stay in one place', 'Google Calendar-თან სინქრონიზაცია — ჯავშნები ერთ ადგილას'),
      t('A PostgreSQL database, hosted on Render', 'PostgreSQL მონაცემთა ბაზა, Render-ის ჰოსტინგზე'),
      t('Your logo, colours and room names', 'თქვენი ლოგო, ფერები და ოთახების სახელები'),
      t('A Georgian interface; an English version is planned', 'ქართული ინტერფეისი; ინგლისური ვერსია იგეგმება'),
      t('A built-in IT-support feature', 'ჩაშენებული IT მხარდაჭერის ფუნქცია'),
      t('An admin panel; on request, company admins who manage only their own rooms', 'ადმინ პანელი; მოთხოვნისას — კომპანიის ადმინი, რომელიც მხოლოდ საკუთარ ოთახებს მართავს'),
    ],
    idealFor: [
      t('Offices and business centres with shared meeting rooms', 'ოფისები და ბიზნეს ცენტრები საერთო შეხვედრების ოთახებით'),
      t('Teams that already plan their time in Google Calendar', 'გუნდები, რომლებიც დროს უკვე Google Calendar-ში გეგმავენ'),
    ],
    included: [
      t('Installation and configuration on your own accounts', 'ინსტალაცია და კონფიგურაცია თქვენს ანგარიშებზე'),
      t('Hosting set up on Render under your account', 'ჰოსტინგის მოწყობა Render-ზე, თქვენი ანგარიშით'),
      t('Google Calendar connection', 'Google Calendar-ის დაკავშირება'),
      t('Deployment to your tablets and a short handover', 'ტაბლეტებზე გაშვება და მოკლე ინსტრუქტაჟი'),
    ],
    notIncluded: [
      t('Tablet hardware', 'ტაბლეტები'),
      t('Hosting and Google fees, paid by you directly on your accounts', 'ჰოსტინგისა და Google-ის ხარჯები — იხდით პირდაპირ, თქვენს ანგარიშებზე'),
      t('Support after installation, unless you choose monthly support', 'მხარდაჭერა ინსტალაციის შემდეგ, თუ ყოველთვიურ მხარდაჭერას არ აირჩევთ'),
      t('Features beyond room booking, unless agreed', 'დაჯავშნის გარდა სხვა ფუნქციები, თუ ცალკე არ შევთანხმდით'),
    ],
    notes: [
      t('Tested with 12 rooms across 3 companies. There is no fixed room limit.', 'ტესტირებულია 12 ოთახზე, 3 კომპანიაში. ოთახების ფიქსირებული ლიმიტი არ არის.'),
    ],
    lastStep: t('Installation starts once we both agree. Monthly support is optional.', 'ინსტალაცია იწყება ორმხრივი თანხმობის შემდეგ. ყოველთვიური მხარდაჭერა არჩევითია.'),
    delivery: 'TODO_EDIT_ME',
    packages: [
      {id: 'install', name: t('Installation', 'ინსტალაცია'), items: [
        t('Setup on your Google and Render accounts', 'მოწყობა თქვენს Google-ისა და Render-ის ანგარიშებზე'),
        t('Your branding and room names', 'თქვენი ბრენდინგი და ოთახების სახელები'),
        t('Deployment to your tablets', 'ტაბლეტებზე გაშვება'),
      ]},
      {id: 'support', name: t('Installation + monthly support', 'ინსტალაცია + ყოველთვიური მხარდაჭერა'), items: [
        t('Everything in Installation', 'ყველაფერი ინსტალაციიდან'),
        t('Updates and fixes', 'განახლებები და შესწორებები'),
        t('Uptime monitoring with email alerts', 'მუშაობის მონიტორინგი ელფოსტის შეტყობინებებით'),
        t('A small monthly fee per company; optional', 'მცირე ყოველთვიური გადასახადი კომპანიაზე; არჩევითი'),
      ]},
    ],
    trust: [
      t('Google Calendar', 'Google Calendar'),
      t('PostgreSQL', 'PostgreSQL'),
      t('Hosted on Render', 'Render ჰოსტინგი'),
      t('Android tablets', 'Android ტაბლეტები'),
      t('Tested with 12 rooms', 'ტესტირებულია 12 ოთახზე'),
      t('Georgian UI', 'ქართული ინტერფეისი'),
    ],
  },
};

export const isPlaceholder = value => typeof value === 'string' && value.includes('TODO_EDIT_ME');
/** Text in the chosen language; a placeholder falls back to `fallback`. */
export const tr = (value, lang, fallback = null) => {
  if (value == null || isPlaceholder(value)) return fallback ? tr(fallback, lang) : '';
  return typeof value === 'string' ? value : (value[lang] ?? value.en);
};
export const offerForProject = id => Object.values(OFFERS).find(offer => offer.projectId === id) || null;
