// The JSON contract behind GET /api/v1/dashboard, read by the Android TV app.
//
// The TV app is sideloaded, so it's usually older than the server. Sections are
// therefore generic: the server decides what to say, the app only knows how to
// draw a row of cards. A new integration shows up on the TV without an app
// update.
//
// Within v1, only add things: optional fields, sections, tones. Never remove or
// rename a field, or change what one means. That needs a /api/v2.

export interface DashboardFeed {
  /** ISO time the feed was built */
  generatedAt: string;
  /** In display order. Services that aren't configured have no section. */
  sections: FeedSection[];
}

export interface FeedSection {
  /** Stable, e.g. "now-playing" */
  id: string;
  title: string;
  /** Tall artwork cards, or text cards */
  layout: "cards" | "posters";
  items: FeedItem[];
  /** Shown under the title: why it's empty, or which service is down */
  messages: string[];
}

export interface FeedItem {
  /** Unique within its section */
  id: string;
  title: string;
  subtitle?: string;
  detail?: string;
  /**
   * An ISO instant ("2026-12-26T01:00:00Z") for the app to show in the TV's time
   * zone, or a plain date ("2026-12-26") when there is no time of day.
   */
  date?: string;
  /** 0-100 */
  progress?: number;
  /** Path on this server, e.g. "/api/tautulli/image?..." */
  image?: string;
  tone?: FeedTone;
  /**
   * Optional in-app screen to open when pressed on the TV, e.g. "weather".
   * Older TV apps ignore unknown fields and keep showing the summary card.
   */
  destination?: string;
}

export type FeedTone = "good" | "active" | "warning" | "bad" | "muted";
