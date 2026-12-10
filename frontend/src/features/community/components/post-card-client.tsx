"use client";

import { useState } from "react";
import { MessageCircleIcon, ThumbsUpIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { authRoutes } from "@/features/auth/lib/routes";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { communityErrorCode, isUnauthenticated } from "../lib/errors";
import { communityRoutes, formatDate } from "../lib/routes";
import type { PostSummary } from "../lib/types";

/** LikeStatusDto: POST and DELETE /api/posts/:id/like answer the new state. */
type LikeStatus = { postId: string; liked: boolean; likeCount: number };

// A feed card. The whole card opens the post (the title link is stretched over it); the author,
// tags, like button and comment count sit above that link so they keep their own action.
export function PostCard({ post }: { post: PostSummary }) {
  const t = useTranslations("Community");
  const locale = useLocale();
  const router = useRouter();
  // The list does not say whether I liked the post, so the first click likes it (liking twice
  // changes nothing on the backend) and later clicks follow the backend's answer.
  const [liked, setLiked] = useState<boolean | null>(null);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [pending, setPending] = useState(false);

  async function toggleLike() {
    setPending(true);
    try {
      const status = await apiFetch<LikeStatus>(`/api/posts/${encodeURIComponent(post.id)}/like`, {
        method: liked ? "DELETE" : "POST",
      });
      setLiked(status.liked);
      setLikeCount(status.likeCount);
    } catch (cause) {
      if (isUnauthenticated(cause)) {
        router.push({ pathname: authRoutes.login, query: { returnTo: communityRoutes.feed } });
        return;
      }
      toast.error(t(`errors.${communityErrorCode(cause)}`));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="relative gap-0 border border-border py-0 transition-colors hover:border-foreground/30">
      <CardHeader className="gap-3 border-b border-border py-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <Link className="relative z-10 font-medium text-foreground hover:underline" href={post.author.id ? communityRoutes.author(post.author.id) : communityRoutes.feed}><bdi>{post.author.name}</bdi></Link>
          <time dateTime={post.publishedAt} className="font-mono" dir="ltr">{formatDate(post.publishedAt, locale)}</time>
        </div>
        <CardTitle className="text-xl leading-snug sm:text-2xl">
          {/* after:absolute after:inset-0 stretches this link over the whole card. */}
          <Link href={communityRoutes.post(post.id)} className="outline-none after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:after:ring-3 focus-visible:after:ring-ring/50">{post.title}</Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="py-5">
        <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{post.excerpt}</p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("tags")}>
          {post.tags.map((tag) => <li key={tag} className="relative z-10"><Link className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground" href={{ pathname: communityRoutes.feed, query: { tag } }}>{tag}</Link></li>)}
        </ul>
      </CardContent>
      <CardFooter className="gap-5 py-3 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={() => void toggleLike()}
          disabled={pending}
          aria-pressed={liked === true}
          aria-label={liked ? t("post.unlike") : t("post.like")}
          className={cn(
            "relative z-10 inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ms-2 transition-colors hover:text-foreground disabled:opacity-60",
            liked && "text-foreground",
          )}
        >
          <ThumbsUpIcon aria-hidden="true" className={cn(liked && "fill-current")} />
          {t("counts.likes", { count: likeCount })}
        </button>
        <span className="inline-flex items-center gap-1.5"><MessageCircleIcon aria-hidden="true" />{t("counts.comments", { count: post.commentCount })}</span>
      </CardFooter>
    </Card>
  );
}
