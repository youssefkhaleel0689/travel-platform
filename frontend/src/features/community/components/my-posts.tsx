"use client";

import { useCallback, useEffect, useState } from "react";
import { FilePenLineIcon, PlusIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/components/common/pager";
import { ErrorState } from "@/components/common/state-panels";
import { Link } from "@/i18n/navigation";
import { apiFetch, toQuery } from "@/lib/api";
import { communityRoutes, formatDate } from "../lib/routes";
import { communityErrorCode, type CommunityErrorCode } from "../lib/errors";
import type { MyPost, PageResult } from "../lib/types";

export function MyPosts({ page }: { page: number }) {
  const t = useTranslations("Community");
  const locale = useLocale();
  const [result, setResult] = useState<PageResult<MyPost> | null>(null);
  const [error, setError] = useState<CommunityErrorCode | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetches and stores the answer. `load` shows the loading state first (Try again); actions
  // refresh with fetchData so the page does not flash a skeleton.
  const fetchData = useCallback(async () => {
    try {
      setResult(await apiFetch<PageResult<MyPost>>(`/api/posts/mine${toQuery({ page })}`));
      setError(null);
    } catch (cause) {
      setError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [page]);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchData();
  }, [fetchData]);
  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7 px-4 py-10 sm:px-6 md:py-16">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-2"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("eyebrow")}</p><h1 className="font-heading text-3xl font-semibold">{t("mine.title")}</h1><p className="text-sm text-muted-foreground">{t("mine.description")}</p></div>
        <Button asChild><Link href={communityRoutes.create}><PlusIcon />{t("feed.writePost")}</Link></Button>
      </header>
      {loading ? <div className="flex flex-col gap-3"><Skeleton className="h-32 w-full" /><Skeleton className="h-32 w-full" /></div> : error ? <ErrorState title={t("states.errorTitle")} description={t(`errors.${error}`)} action={<Button variant="outline" onClick={() => void load()}>{t("states.retry")}</Button>} /> : result?.items.length ? <>
        <ol className="flex flex-col gap-3">
          {result.items.map((post) => <li key={post.id}>
            <Card className="border border-border"><CardHeader className="flex flex-wrap items-start justify-between gap-3"><div className="flex flex-col gap-1"><CardTitle><Link href={communityRoutes.post(post.id)} className="hover:underline">{post.title}</Link></CardTitle><p className="text-xs text-muted-foreground"><time dateTime={post.updatedAt} className="font-mono" dir="ltr">{formatDate(post.updatedAt, locale)}</time></p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-border px-2.5 py-1 text-xs">{t(`post.status.${post.status}`)}</span>{post.moderationState !== "VISIBLE" ? <span className="rounded-full border border-border px-2.5 py-1 text-xs">{t(`moderation.${post.moderationState}`)}</span> : null}</div></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"><span>{t("counts.likes", { count: post.likeCount })} · {t("counts.comments", { count: post.commentCount })}</span><Button asChild size="sm" variant="outline"><Link href={communityRoutes.edit(post.id)}><FilePenLineIcon />{t("post.edit")}</Link></Button></CardContent></Card>
          </li>)}
        </ol>
        <Pager meta={result.meta} label={t("mine.pagesLabel")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: result.meta.page, total: result.meta.totalPages })} hrefFor={(nextPage) => ({ pathname: communityRoutes.mine, query: { page: nextPage } })} />
      </> : <Empty className="border border-border"><EmptyHeader><EmptyMedia variant="icon"><FilePenLineIcon /></EmptyMedia><EmptyTitle>{t("mine.emptyTitle")}</EmptyTitle><EmptyDescription>{t("mine.emptyDescription")}</EmptyDescription></EmptyHeader><Button asChild><Link href={communityRoutes.create}>{t("feed.writePost")}</Link></Button></Empty>}
    </div>
  );
}
