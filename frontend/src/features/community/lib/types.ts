import type { Page, PageMeta } from "@/lib/api";

export type AuthorBrief = { id: string | null; name: string };
export type ModerationState = "VISIBLE" | "HIDDEN" | "DELETED";
export type PostStatus = "DRAFT" | "PUBLISHED";
export type PostImage = { id: string; url: string; mimeType: "image/jpeg" | "image/png"; sizeBytes: number };

export type PostSummary = {
  id: string;
  title: string;
  excerpt: string;
  author: AuthorBrief;
  tags: string[];
  likeCount: number;
  commentCount: number;
  interactionScore: number;
  publishedAt: string;
};

export type MyPost = {
  id: string;
  title: string;
  status: PostStatus;
  moderationState: ModerationState;
  likeCount: number;
  commentCount: number;
  createdAt: string;
  publishedAt: string | null;
  updatedAt: string;
};

export type Comment = {
  id: string;
  postId: string;
  author: AuthorBrief;
  body: string;
  edited: boolean;
  moderationState?: ModerationState;
  createdAt: string;
  updatedAt: string;
};

export type PostDetail = {
  id: string;
  title: string;
  body: string;
  status: PostStatus;
  moderationState: ModerationState;
  author: AuthorBrief;
  tags: string[];
  images: PostImage[];
  itineraryId?: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe?: boolean;
  isAuthor: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  comments: Page<Comment>;
};

export type AuthorPage = {
  id: string;
  name: string;
  joinedAt: string;
  posts: Page<PostSummary>;
  publicItineraries: Page<{ id: string; title: string; countries: string[]; startDate: string; dayCount: number; visibility: "public" | "private"; updatedAt: string; authorId: string; cities: string[] }>;
};

export type ReportReason = "SPAM" | "HARASSMENT" | "HATE_SPEECH" | "INAPPROPRIATE" | "MISINFORMATION" | "OTHER";
export type ReportStatus = "OPEN" | "DISMISSED" | "HIDDEN" | "DELETED";
export type ReportItem = {
  id: string;
  target: {
    type: "POST" | "COMMENT" | "REVIEW" | "ITINERARY";
    id: string;
    exists: boolean;
    moderationState?: ModerationState;
    ownerId?: string;
    preview?: string;
  };
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reporterId: string;
  reporterName: string | null;
  reviewerId: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type AuditAction =
  | "ACCOUNT_SUSPENDED" | "ACCOUNT_REACTIVATED" | "ACCOUNT_PASSWORD_RESET" | "MODERATOR_CREATED"
  | "PROVIDER_DEACTIVATED" | "PROVIDER_REACTIVATED" | "CONTENT_HIDDEN" | "CONTENT_RESTORED"
  | "CONTENT_DELETED" | "REPORT_DISMISSED" | "FLIGHT_CANCELLED" | "REFUND_RETRIED";
export type AuditEntity = "ACCOUNT" | "HOTEL" | "AIRLINE" | "POST" | "COMMENT" | "REVIEW" | "ITINERARY" | "REPORT" | "FLIGHT" | "REFUND";
export type AuditLog = {
  id: string;
  actorId: string;
  actorName: string | null;
  action: AuditAction;
  entityType: AuditEntity;
  entityId: string;
  /** Account, hotel or airline name; null for other kinds or when it no longer exists. */
  entityName: string | null;
  /** Email, hotel address or IATA code; null whenever entityName is. */
  entityDetail: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
};

export type PageResult<T> = { items: T[]; meta: PageMeta };
