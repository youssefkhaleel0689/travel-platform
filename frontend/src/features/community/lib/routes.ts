export const communityRoutes = {
  feed: "/blog" as const,
  create: "/blog/new" as const,
  mine: "/blog/mine" as const,
  post: (postId: string) => ({ pathname: "/blog/[postId]" as const, params: { postId } }),
  edit: (postId: string) => ({ pathname: "/blog/[postId]/edit" as const, params: { postId } }),
  author: (authorId: string) => ({ pathname: "/blog/authors/[authorId]" as const, params: { authorId } }),
};

export function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
}
