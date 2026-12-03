declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    TIDE_OWNER_EMAIL?: string;
    TIDE_SETUP_TOKEN?: string;
    TIDE_SESSION_KEY?: string;
  }
}
