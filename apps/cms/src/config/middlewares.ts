// The health route answers before any other middleware (SCF-F-5), then the content interface for
// web (PUB-F-4); the rest is the Strapi default.
export default [
  "global::health",
  "global::content-interface",
  "strapi::logger",
  "strapi::errors",
  "strapi::security",
  "strapi::cors",
  "strapi::poweredBy",
  "strapi::query",
  "strapi::body",
  "strapi::session",
  "strapi::favicon",
  "strapi::public",
];
