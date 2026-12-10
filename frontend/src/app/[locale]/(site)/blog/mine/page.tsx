import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { MyPosts } from "@/features/community/components/my-posts";

type SearchParams = Promise<{ page?: string | string[] }>;

async function MyPostsPageContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const rawPage = Array.isArray(query.page) ? query.page[0] : query.page;
  const parsed = Number(rawPage ?? "1");
  return <MyPosts key={rawPage ?? "1"} page={Number.isInteger(parsed) && parsed > 0 ? parsed : 1} />;
}

export default function MyPostsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-10"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-36 w-full" /></div>}><MyPostsPageContent searchParams={searchParams} /></Suspense>;
}
