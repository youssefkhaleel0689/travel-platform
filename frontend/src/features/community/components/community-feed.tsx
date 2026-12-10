"use client";

import { useCallback, useEffect, useState } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/components/common/pager";
import { apiFetch, toQuery } from "@/lib/api";
import { communityRoutes } from "../lib/routes";
import { communityErrorCode, type CommunityErrorCode } from "../lib/errors";
import type { PageResult, PostSummary } from "../lib/types";
import { PostCard } from "./post-card-client";

type CommunityFeedProps = { initialPage: number; initialKeyword: string; initialTag: string };

export function CommunityFeed({ initialPage, initialKeyword, initialTag }: CommunityFeedProps) {
  const t = useTranslations("Community");
  const router = useRouter();
  const [keyword, setKeyword] = useState(initialKeyword);
  const [draftKeyword, setDraftKeyword] = useState(initialKeyword);
  const [tag, setTag] = useState(initialTag);
  const page = initialPage;
  const [result, setResult] = useState<PageResult<PostSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<CommunityErrorCode | null>(null);

  // Fetches and stores the answer. `load` shows the loading state first (Try again); actions
  // refresh with fetchData so the page does not flash a skeleton.
  const fetchData = useCallback(async () => {
    try {
      const data = await apiFetch<PageResult<PostSummary>>(`/api/posts${toQuery({ page, keyword: keyword || undefined, tag: tag || undefined })}`);
      setResult(data);
      setError(null);
    } catch (cause) {
      setError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [keyword, page, tag]);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchData();
  }, [fetchData]);

  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  function applySearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextKeyword = draftKeyword.trim();
    setKeyword(nextKeyword);
    router.replace({ pathname: communityRoutes.feed, query: { ...(nextKeyword ? { keyword: nextKeyword } : {}), ...(tag ? { tag } : {}) } });
  }

  function clearTag() {
    setTag("");
    router.replace({ pathname: communityRoutes.feed, query: keyword ? { keyword } : {} });
  }

  const pager = result?.meta;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6 md:py-16">
      <header className="flex flex-col gap-5 border-b border-border pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("eyebrow")}</p>
          <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">{t("feed.title")}</h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("feed.description")}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link href={communityRoutes.mine}>{t("feed.myPosts")}</Link></Button>
          <Button asChild><Link href={communityRoutes.create}>{t("feed.writePost")}</Link></Button>
        </div>
      </header>

      <form onSubmit={applySearch} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon aria-hidden="true" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={draftKeyword} onChange={(event) => setDraftKeyword(event.target.value)} placeholder={t("feed.searchPlaceholder")} className="ps-9" aria-label={t("feed.searchLabel")} />
        </div>
        <Button type="submit"><SearchIcon />{t("feed.search")}</Button>
      </form>

      {tag ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("feed.filteredBy")}</span>
          <span className="rounded-full border border-border px-3 py-1 font-medium">{tag}</span>
          <Button type="button" variant="ghost" size="sm" onClick={clearTag}><XIcon />{t("feed.clearFilter")}</Button>
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="rounded-xl border border-border p-6 text-sm">
          <p className="font-medium">{t("states.errorTitle")}</p>
          <p className="mt-1 text-muted-foreground">{t(`errors.${error}`)}</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => void load()}>{t("states.retry")}</Button>
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-4" aria-label={t("states.loading")}>
          {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-56 w-full rounded-xl" />)}
        </div>
      ) : result?.items.length ? (
        <>
          <ol className="grid gap-4" aria-label={t("feed.results")}>
            {result.items.map((post) => <li key={post.id}><PostCard post={post} /></li>)}
          </ol>
          {pager ? <Pager meta={pager} label={t("feed.pagesLabel")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: pager.page, total: pager.totalPages })} hrefFor={(nextPage) => ({ pathname: communityRoutes.feed, query: { page: nextPage, ...(keyword ? { keyword } : {}), ...(tag ? { tag } : {}) } })} /> : null}
        </>
      ) : (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><SearchIcon /></EmptyMedia>
            <EmptyTitle>{t("feed.emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("feed.emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {result?.meta.totalItems ? <p className="text-center text-xs text-muted-foreground">{t("feed.resultCount", { count: result.meta.totalItems })}</p> : null}
    </div>
  );
}
