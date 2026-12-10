import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PostDetail } from "@/features/community/components/post-detail";

type SearchParams = Promise<{ commentsPage?: string | string[] }>;

async function PostPageContent({ params, searchParams }: { params: Promise<{ postId: string }>; searchParams: SearchParams }) {
  const [{ postId }, query] = await Promise.all([params, searchParams]);
  const rawPage = Array.isArray(query.commentsPage) ? query.commentsPage[0] : query.commentsPage;
  const parsedPage = Number(rawPage ?? "1");
  return <PostDetail key={`${postId}:${rawPage ?? "1"}`} postId={postId} commentsPage={Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1} />;
}

export default function PostPage({ params, searchParams }: { params: Promise<{ postId: string }>; searchParams: SearchParams }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-10"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-72 w-full" /></div>}><PostPageContent params={params} searchParams={searchParams} /></Suspense>;
}
