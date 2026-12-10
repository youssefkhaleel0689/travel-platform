"use client";

import { MessageCircleIcon, ThumbsUpIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { communityRoutes, formatDate } from "../lib/routes";
import type { PostSummary } from "../lib/types";

export function PostCard({ post }: { post: PostSummary }) {
  const t = useTranslations("Community");
  const locale = useLocale();
  return (
    <Card className="gap-0 border border-border py-0">
      <CardHeader className="gap-3 border-b border-border py-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <Link className="font-medium text-foreground hover:underline" href={post.author.id ? communityRoutes.author(post.author.id) : communityRoutes.feed}><bdi>{post.author.name}</bdi></Link>
          <time dateTime={post.publishedAt} className="font-mono" dir="ltr">{formatDate(post.publishedAt, locale)}</time>
        </div>
        <CardTitle className="text-xl leading-snug sm:text-2xl"><Link href={communityRoutes.post(post.id)} className="hover:underline">{post.title}</Link></CardTitle>
      </CardHeader>
      <CardContent className="py-5">
        <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{post.excerpt}</p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("tags")}>
          {post.tags.map((tag) => <li key={tag}><Link className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground" href={{ pathname: communityRoutes.feed, query: { tag } }}>{tag}</Link></li>)}
        </ul>
      </CardContent>
      <CardFooter className="gap-5 py-3 text-xs text-muted-foreground">
        {/* The counts open the post, where liking and commenting happen. */}
        <Link href={communityRoutes.post(post.id)} className="inline-flex items-center gap-1.5 hover:text-foreground"><ThumbsUpIcon aria-hidden="true" />{t("counts.likes", { count: post.likeCount })}</Link>
        <Link href={communityRoutes.post(post.id)} className="inline-flex items-center gap-1.5 hover:text-foreground"><MessageCircleIcon aria-hidden="true" />{t("counts.comments", { count: post.commentCount })}</Link>
      </CardFooter>
    </Card>
  );
}
