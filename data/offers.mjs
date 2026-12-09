/**
 * Sales information for the two projects offered to businesses (Tsero and MeeTab).
 * This is the only place to edit offer text, prices and links.
 *
 * After editing, run:   node tools/sync-projects.mjs
 * That refreshes the small "Available for your business" block on the Home and Projects cards.
 * The pop-up panel reads this file directly, so it is always current.
 *
 * Every value marked TODO_EDIT_ME is a placeholder. While it is in place the site shows
 * "Pricing on request", hides the Fiverr button and uses the email already printed in the footer.
 * Nothing here is a review, a client name, a rating or a usage number, and none may be added unless it is real.
 */
import {PROJECTS} from './projects.mjs';

export const OFFER_SETTINGS = {
  // The existing Contact form endpoint (Formspree). Inquiries from the panel go to the same inbox.
  inquiryEndpoint: 'https://formspree.io/f/xjgdyjka',
  // Used only by the "send by email instead" fallback. Leave as the placeholder to use the footer email.
  contactEmail: 'TODO_EDIT_ME',
  // Shown when a delivery time or price is still a placeholder.
  deliveryFallback: 'Agreed per project',
  priceFallback: 'Pricing on request',
};

const accentOf = id => PROJECTS.find(project => project.id === id).accent;

export const OFFERS = {
  tsero: {
    projectId: 'tsero',
    slug: 'tsero',
    name: 'Tsero',
    accent: accentOf('tsero'), // #FF3316
    badge: 'For Restaurants',
    valueProp: 'A custom food-delivery app design and MVP for your restaurant or delivery startup.',
    priceFrom: 'TODO_EDIT_ME', // e.g. '$490'
    fiverrUrl: 'TODO_EDIT_ME', // full https:// link to your Fiverr gig
    demo: {kind: 'inquiry'}, // Tsero demo requests open the inquiry panel
    whatYouGet: [
      'Branding for your food-delivery product: logo and colour system',
      'UI/UX design for browsing, cart, checkout, payment and profile screens',
      'Courier-tracking screens designed for your delivery flow',
      'A clickable interactive prototype you can test with real users',
      'A front-end MVP of the core ordering flow',
      'Design built around Georgian food delivery',
    ],
    idealFor: [
      'Restaurants and cafés planning their own ordering app',
      'Delivery startups that want to validate an idea before development',
    ],
    included: [
      'Design and prototype work by one designer',
      'Front-end MVP of the ordering flow (package dependent)',
      'Design files and assets handed over',
    ],
    notIncluded: [
      'A live ordering backend, real payments or courier operations',
      'App-store publishing',
      'The Tsero concept as a ready-to-use platform: it is a design concept with a front-end demo',
    ],
    delivery: 'TODO_EDIT_ME', // e.g. '2-4 weeks depending on the package'
    packages: [
      {id: 'concept', name: 'Design Concept', from: 'TODO_EDIT_ME', items: ['Branding and colour system', 'Key screens for your product']},
      {id: 'prototype', name: 'Design + Prototype', from: 'TODO_EDIT_ME', items: ['Everything in Design Concept', 'Full UI/UX flow', 'Clickable interactive prototype']},
      {id: 'mvp', name: 'Design + MVP', from: 'TODO_EDIT_ME', items: ['Everything in Design + Prototype', 'Front-end MVP of the ordering flow']},
    ],
    // Facts that already exist in the project; nothing invented.
    trust: ['Branding, UI/UX and prototype', 'Georgian food delivery', 'Interactive demo in this portfolio', 'Brand colour #FF3316'],
  },

  meetab: {
    projectId: 'jbl', // MeeTab uses the id "jbl" in data/projects.mjs
    slug: 'meetab',
    name: 'MeeTab',
    accent: accentOf('jbl'), // #FA6E5F
    badge: 'For Offices',
    valueProp: 'A tablet meeting-room booking app, installed, branded and hosted for your office.',
    priceFrom: 'TODO_EDIT_ME', // e.g. '$250'
    fiverrUrl: 'TODO_EDIT_ME',
    // "live": desktop visitors open the working sample-data demo; phones and tablets open the inquiry panel.
    demo: {kind: 'live', url: 'showroom/meetab-demo.html'},
    whatYouGet: [
      'A room-booking screen for an Android tablet at the meeting-room door',
      'Google Calendar integration, so bookings stay in sync',
      'PostgreSQL storage, hosted on Render',
      'Your logo, colours and room names',
      'Georgian-language interface',
      'A built-in IT-support feature',
    ],
    idealFor: [
      'Offices and coworking spaces with shared meeting rooms',
      'Teams that already plan their time in Google Calendar',
    ],
    included: [
      'Setup and configuration',
      'Branding to your identity',
      'Hosting set up on Render',
      'Deployment to your Android tablet',
    ],
    notIncluded: [
      'The tablet hardware',
      'Third-party hosting and Google account fees',
      'Features outside the booking app unless agreed',
    ],
    delivery: 'TODO_EDIT_ME', // e.g. 'Within a week of receiving your calendar access'
    packages: [
      {id: 'setup', name: 'Setup', from: 'TODO_EDIT_ME', items: ['Install and configure for your office', 'Google Calendar connection', 'Hosting and tablet deployment']},
      {id: 'branded', name: 'Setup + Branding', from: 'TODO_EDIT_ME', items: ['Everything in Setup', 'Your logo, colours and room names']},
      {id: 'support', name: 'Monthly Support', from: 'TODO_EDIT_ME', items: ['Ongoing support after installation', 'Billed monthly']},
    ],
    trust: ['Google Calendar integration', 'PostgreSQL', 'Hosted on Render', 'Android tablet deployment', 'IT-support feature', 'Georgian UI'],
  },
};

export const isPlaceholder = value => typeof value === 'string' && value.includes('TODO_EDIT_ME');
export const priceText = value => isPlaceholder(value) ? OFFER_SETTINGS.priceFallback : value;
export const deliveryText = value => isPlaceholder(value) ? OFFER_SETTINGS.deliveryFallback : value;
export const offerForProject = id => Object.values(OFFERS).find(offer => offer.projectId === id) || null;
