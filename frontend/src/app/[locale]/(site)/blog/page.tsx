import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { CommunityFeed } from "@/features/community/components/community-feed";

type SearchParams = Promise<{ keyword?: string | string[]; tag?: string | string[]; page?: string | string[] }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function FeedPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const parsedPage = Number(first(query.page) ?? "1");
  return (
    <CommunityFeed
      key={`${first(query.page) ?? "1"}:${first(query.keyword) ?? ""}:${first(query.tag) ?? ""}`}
      initialPage={Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1}
      initialKeyword={first(query.keyword) ?? ""}
      initialTag={first(query.tag) ?? ""}
    />
  );
}

export default function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-10"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-56 w-full" /></div>}><FeedPage searchParams={searchParams} /></Suspense>;
}
