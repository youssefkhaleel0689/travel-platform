export const communityRoutes = {
  feed: "/blog" as const,
  create: "/blog/new" as const,
  mine: "/blog/mine" as const,
  // Plain paths: our next-intl routing has no `pathnames` map, so { pathname, params } objects are
  // not filled in and Next rejects "/blog/[postId]" as a dynamic href.
  post: (postId: string) => `/blog/${encodeURIComponent(postId)}`,
  edit: (postId: string) => `/blog/${encodeURIComponent(postId)}/edit`,
  author: (authorId: string) => `/blog/authors/${encodeURIComponent(authorId)}`,
};

export function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
}
