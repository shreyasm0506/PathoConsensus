// URL of the PathoConnect Express backend (see its README: npm run dev -> port 5000).
export const API_BASE = `http://${location.hostname || 'localhost'}:5000/api`;
// Prefix for links if the site is served from a sub-folder (e.g. '/pathoconnect'). Normally ''.
export const BASE_PATH = '';
// Shows one-click demo logins on the login page (accounts are created by `npm run seed`).
// Set to false before going to production.
export const DEMO_MODE = true;
