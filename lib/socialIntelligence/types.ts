/**
 * gòke Social Intelligence — normalized profile schema.
 * Facts only: empty fields stay empty; AI must not invent them.
 * Local-only extractors (no paid APIs).
 */

export type Platform =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "linkedin"
  | "x"
  | "youtube"
  | "google_maps"
  | "website"
  | "unknown";

export type ProfileKind =
  | "business"
  | "professional"
  | "creator"
  | "personal"
  | "unknown";

export type SourceStatus =
  | "success"
  | "partial"
  | "blocked"
  | "unsupported"
  | "failed"
  | "skipped";

export interface SourceRecord {
  platform: Platform;
  url: string;
  method: string;
  status: SourceStatus;
  retrievedAt: string;
  fields: string[];
  warnings?: string[];
}

export interface MediaAsset {
  url: string;
  type: "image" | "video" | "audio" | "unknown";
  alt?: string;
  title?: string;
  sourceUrl: string;
  width?: number;
  height?: number;
}

export interface SocialPost {
  id?: string;
  url?: string;
  text?: string;
  publishedAt?: string;
  media: MediaAsset[];
  likes?: number;
  comments?: number;
  shares?: number;
  platform: Platform;
}

export interface GokeProfile {
  profile: {
    kind: ProfileKind;
    name?: string;
    username?: string;
    headline?: string;
    description?: string;
    category?: string;
    website?: string;
    avatarUrl?: string;
    coverImageUrl?: string;
    language?: string;
  };
  contact: {
    emails: string[];
    phones: string[];
    whatsapp?: string;
    address?: string;
    city?: string;
    region?: string;
    country?: string;
    openingHours: string[];
  };
  branding: {
    logoUrl?: string;
    colors: string[];
    brandVoice?: string;
    keywords: string[];
  };
  professional: {
    jobTitle?: string;
    employer?: string;
    experience: string[];
    education: string[];
    skills: string[];
    certifications: string[];
    achievements: string[];
  };
  commerce: {
    products: Array<{
      name: string;
      description?: string;
      price?: string;
      imageUrl?: string;
      url?: string;
    }>;
    services: Array<{ name: string; description?: string; price?: string }>;
    currencies: string[];
  };
  reputation: {
    rating?: number;
    reviewCount?: number;
    testimonials: string[];
  };
  socialProfiles: Array<{ platform: Platform; url: string; username?: string }>;
  media: MediaAsset[];
  posts: SocialPost[];
  sourceProvenance: SourceRecord[];
  extraction: {
    startedAt: string;
    completedAt?: string;
    durationMs?: number;
    confidence: number;
    completeness: number;
    warnings: string[];
    errors: string[];
  };
}

export interface ExtractionOptions {
  kind?: ProfileKind;
  maxPages?: number;
  maxAssets?: number;
  includePosts?: boolean;
  timeoutMs?: number;
  /** Follow website links found on social profiles (default true). */
  followWebsite?: boolean;
}

export interface ExtractionResult {
  profile: GokeProfile;
  normalizedJson: GokeProfile;
}

export interface ProviderResult {
  platform: Platform;
  url: string;
  method: string;
  status: SourceStatus;
  data: Record<string, unknown>;
  warnings: string[];
}
