import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthorPage } from "@/features/community/components/author-page";

type SearchParams = Promise<{ page?: string | string[]; itinerariesPage?: string | string[] }>;

async function AuthorPageContent({ params, searchParams }: { params: Promise<{ authorId: string }>; searchParams: SearchParams }) {
  const { authorId } = await params;
  const query = await searchParams;
  const pageRaw = Array.isArray(query.page) ? query.page[0] : query.page;
  const itinerariesRaw = Array.isArray(query.itinerariesPage) ? query.itinerariesPage[0] : query.itinerariesPage;
  const posts = Number(pageRaw ?? "1");
  const itineraries = Number(itinerariesRaw ?? "1");
  return <AuthorPage key={`${authorId}:${pageRaw ?? "1"}:${itinerariesRaw ?? "1"}`} authorId={authorId} postsPage={Number.isInteger(posts) && posts > 0 ? posts : 1} itinerariesPage={Number.isInteger(itineraries) && itineraries > 0 ? itineraries : 1} />;
}

export default function AuthorPageRoute({ params, searchParams }: { params: Promise<{ authorId: string }>; searchParams: SearchParams }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-10"><Skeleton className="h-24 w-2/3" /><Skeleton className="h-52 w-full" /></div>}><AuthorPageContent params={params} searchParams={searchParams} /></Suspense>;
}
