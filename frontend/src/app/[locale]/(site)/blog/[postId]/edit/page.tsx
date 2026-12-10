import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PostEditor } from "@/features/community/components/post-editor";

async function EditPostPageContent({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  return <PostEditor postId={postId} />;
}

export default function EditPostPage({ params }: { params: Promise<{ postId: string }> }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-10"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-56 w-full" /></div>}><EditPostPageContent params={params} /></Suspense>;
}
