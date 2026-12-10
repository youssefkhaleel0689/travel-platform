"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDaysIcon, MapIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/components/common/pager";
import { ErrorState } from "@/components/common/state-panels";
import { apiFetch, toQuery } from "@/lib/api";
import { formatDate } from "../lib/routes";
import { communityErrorCode, type CommunityErrorCode } from "../lib/errors";
import type { AuthorPage as AuthorModel } from "../lib/types";
import { PostCard } from "./post-card-client";

type AuthorPageProps = { authorId: string; postsPage: number; itinerariesPage: number };

export function AuthorPage({ authorId, postsPage, itinerariesPage }: AuthorPageProps) {
  const t = useTranslations("Community");
  const locale = useLocale();
  const [author, setAuthor] = useState<AuthorModel | null>(null);
  const [error, setError] = useState<CommunityErrorCode | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetches and stores the answer. `load` shows the loading state first (Try again); actions
  // refresh with fetchData so the page does not flash a skeleton.
  const fetchData = useCallback(async () => {
    try {
      setAuthor(await apiFetch<AuthorModel>(`/api/authors/${encodeURIComponent(authorId)}${toQuery({ page: postsPage, itinerariesPage })}`));
      setError(null);
    } catch (cause) {
      setError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [authorId, itinerariesPage, postsPage]);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchData();
  }, [fetchData]);
  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  if (loading) return <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-10"><Skeleton className="h-24 w-2/3" /><Skeleton className="h-52 w-full" /></div>;
  if (error || !author) return <div className="mx-auto w-full max-w-5xl px-4 py-12"><ErrorState title={t("states.errorTitle")} description={t(`errors.${error ?? "UNKNOWN_ERROR"}`)} action={<Button variant="outline" onClick={() => void load()}>{t("states.retry")}</Button>} /></div>;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6 md:py-16">
      <header className="flex flex-col gap-3 border-b border-border pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl"><bdi>{author.name}</bdi></h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDaysIcon aria-hidden="true" />{t("author.joined", { date: formatDate(author.joinedAt, locale) })}</p>
      </header>
      <section className="flex flex-col gap-5" aria-labelledby="author-posts-title">
        <div className="flex items-end justify-between gap-3"><h2 id="author-posts-title" className="font-heading text-2xl font-semibold">{t("author.postsTitle")}</h2><span className="text-sm text-muted-foreground">{t("feed.resultCount", { count: author.posts.meta.totalItems })}</span></div>
        {author.posts.items.length ? <><ol className="flex flex-col gap-4">{author.posts.items.map((post) => <li key={post.id}><PostCard post={post} /></li>)}</ol><Pager meta={author.posts.meta} label={t("author.postPages")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: author.posts.meta.page, total: author.posts.meta.totalPages })} hrefFor={(page) => ({ pathname: "/blog/authors/[authorId]", params: { authorId }, query: { page, ...(itinerariesPage > 1 ? { itinerariesPage } : {}) } })} /></> : <Empty className="border border-border"><EmptyHeader><EmptyMedia variant="icon"><MapIcon /></EmptyMedia><EmptyTitle>{t("author.noPosts")}</EmptyTitle><EmptyDescription>{t("author.noPostsDescription")}</EmptyDescription></EmptyHeader></Empty>}
      </section>
      <section className="flex flex-col gap-5" aria-labelledby="author-itineraries-title">
        <div className="flex items-end justify-between gap-3"><h2 id="author-itineraries-title" className="font-heading text-2xl font-semibold">{t("author.itinerariesTitle")}</h2><span className="text-sm text-muted-foreground">{t("feed.resultCount", { count: author.publicItineraries.meta.totalItems })}</span></div>
        {author.publicItineraries.items.length ? <><ol className="grid gap-3 sm:grid-cols-2">
          {author.publicItineraries.items.map((itinerary) => <li key={itinerary.id}><Card className="h-full border border-border"><CardHeader><CardTitle><bdi>{itinerary.title}</bdi></CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm text-muted-foreground"><span>{t("author.itineraryDays", { count: itinerary.dayCount })}</span><span className="font-mono" dir="ltr">{itinerary.startDate}</span><span>{itinerary.countries.join(", ")}</span></CardContent></Card></li>)}
        </ol><Pager meta={author.publicItineraries.meta} label={t("author.itineraryPages")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: author.publicItineraries.meta.page, total: author.publicItineraries.meta.totalPages })} hrefFor={(page) => ({ pathname: "/blog/authors/[authorId]", params: { authorId }, query: { itinerariesPage: page, ...(postsPage > 1 ? { page: postsPage } : {}) } })} /></> : <Empty className="border border-border"><EmptyHeader><EmptyMedia variant="icon"><MapIcon /></EmptyMedia><EmptyTitle>{t("author.noItineraries")}</EmptyTitle><EmptyDescription>{t("author.noItinerariesDescription")}</EmptyDescription></EmptyHeader></Empty>}
      </section>
    </div>
  );
}
