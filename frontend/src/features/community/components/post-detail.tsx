"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeftIcon, HeartIcon, MessageCircleIcon, PencilIcon, SendIcon, ThumbsUpIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/components/common/pager";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ErrorState } from "@/components/common/state-panels";
import { API_URL, apiFetch, toQuery } from "@/lib/api";
import { Link, useRouter } from "@/i18n/navigation";
import { communityRoutes, formatDate } from "../lib/routes";
import { communityErrorCode, type CommunityErrorCode } from "../lib/errors";
import type { Comment, PageResult, PostDetail as PostModel } from "../lib/types";
import { ReportAction } from "@/features/shared/report/report-action";
import { AttachedItinerary } from "./attached-itinerary";

type UserBrief = { id: string; name: string };
type PostDetailProps = { postId: string; commentsPage: number };

export function PostDetail({ postId, commentsPage }: PostDetailProps) {
  const t = useTranslations("Community");
  const locale = useLocale();
  const router = useRouter();
  const [post, setPost] = useState<PostModel | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsMeta, setCommentsMeta] = useState<PostModel["comments"]["meta"] | null>(null);
  const [viewer, setViewer] = useState<UserBrief | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<CommunityErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  // Fetches and stores the answer. `load` shows the loading state first (Try again); actions
  // refresh with fetchData so the page does not flash a skeleton.
  const fetchData = useCallback(async () => {
    try {
      const [detail, me] = await Promise.all([
        apiFetch<PostModel>(`/api/posts/${encodeURIComponent(postId)}`),
        apiFetch<UserBrief>("/api/auth/me").catch(() => null),
      ]);
      setPost(detail);
      setViewer(me);
      if (commentsPage === 1) {
        setComments(detail.comments.items);
        setCommentsMeta(detail.comments.meta);
      } else {
        const page = await apiFetch<PageResult<Comment>>(`/api/posts/${encodeURIComponent(postId)}/comments${toQuery({ page: commentsPage })}`);
        setComments(page.items);
        setCommentsMeta(page.meta);
      }
      setError(null);
    } catch (cause) {
      setError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [commentsPage, postId]);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchData();
  }, [fetchData]);

  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  async function toggleLike() {
    if (!post) return;
    setPending(true);
    try {
      await apiFetch(`/api/posts/${encodeURIComponent(post.id)}/like`, { method: post.likedByMe ? "DELETE" : "POST" });
      await fetchData();
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
    } finally {
      setPending(false);
    }
  }

  async function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || !post) return;
    setPending(true);
    try {
      await apiFetch(`/api/posts/${encodeURIComponent(post.id)}/comments`, { method: "POST", body: JSON.stringify({ body: draft.trim() }) });
      setDraft("");
      await fetchData();
      toast.success(t("comments.added"));
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
    } finally {
      setPending(false);
    }
  }

  async function saveComment(comment: Comment) {
    if (!editBody.trim()) return;
    setPending(true);
    try {
      await apiFetch(`/api/comments/${encodeURIComponent(comment.id)}`, { method: "PATCH", body: JSON.stringify({ body: editBody.trim() }) });
      setEditing(null);
      await fetchData();
      toast.success(t("comments.updated"));
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
    } finally {
      setPending(false);
    }
  }

  async function deleteComment(comment: Comment) {
    setPending(true);
    try {
      await apiFetch(`/api/comments/${encodeURIComponent(comment.id)}`, { method: "DELETE" });
      await fetchData();
      toast.success(t("comments.deleted"));
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
      throw cause;
    } finally {
      setPending(false);
    }
  }

  async function deletePost() {
    if (!post) return;
    try {
      await apiFetch(`/api/posts/${encodeURIComponent(post.id)}`, { method: "DELETE" });
      toast.success(t("post.deleted"));
      router.replace(communityRoutes.feed);
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
      throw cause;
    }
  }

  if (loading) return <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-10"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-80 w-full" /><Skeleton className="h-48 w-full" /></div>;
  if (error || !post) return <div className="mx-auto w-full max-w-4xl px-4 py-12"><ErrorState title={t("states.errorTitle")} description={t(`errors.${error ?? "UNKNOWN_ERROR"}`)} action={<Button variant="outline" onClick={() => void load()}>{t("states.retry")}</Button>} /></div>;

  const isOwner = post.isAuthor || viewer?.id === post.author.id;
  const postStatusText = post.status === "DRAFT" ? t("post.status.DRAFT") : t("post.status.PUBLISHED");

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6 md:py-16">
      <Button asChild variant="ghost" className="w-fit"><Link href={communityRoutes.feed}><ArrowLeftIcon className="rtl:rotate-180" />{t("post.backToFeed")}</Link></Button>
      <header className="flex flex-col gap-5 border-b border-border pb-7">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <Link href={post.author.id ? communityRoutes.author(post.author.id) : communityRoutes.feed} className="font-medium text-foreground hover:underline"><bdi>{post.author.name}</bdi></Link>
          <span aria-hidden="true">·</span>
          <time dateTime={post.publishedAt ?? post.createdAt} className="font-mono" dir="ltr">{formatDate(post.publishedAt ?? post.createdAt, locale)}</time>
          {post.status === "DRAFT" || post.moderationState !== "VISIBLE" ? <span className="rounded-full border border-border px-2 py-1 text-xs">{post.moderationState !== "VISIBLE" ? t(`moderation.${post.moderationState}`) : postStatusText}</span> : null}
        </div>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">{post.title}</h1>
        <ul className="flex flex-wrap gap-2" aria-label={t("tags")}>
          {post.tags.map((tag) => <li key={tag}><Link className="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground" href={{ pathname: communityRoutes.feed, query: { tag } }}>{tag}</Link></li>)}
        </ul>
        {isOwner ? <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm"><Link href={communityRoutes.edit(post.id)}><PencilIcon />{t("post.edit")}</Link></Button>
          <ConfirmDialog title={t("post.deleteTitle")} description={t("post.deleteDescription")} confirmLabel={t("post.delete")} cancelLabel={t("common.cancel")} onConfirm={deletePost} trigger={<Button variant="destructive" size="sm"><Trash2Icon />{t("post.delete")}</Button>} />
        </div> : <ReportAction targetType="POST" targetId={post.id} />}
      </header>

      {post.images.length ? <ul className="grid gap-3 sm:grid-cols-2" aria-label={t("post.images")}>
        {post.images.map((image) => <li key={image.id} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-card"><Image src={`${API_URL}${image.url}`} alt={post.title} fill unoptimized sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" /></li>)}
      </ul> : null}

      <div className="whitespace-pre-wrap text-base leading-8 text-foreground sm:text-lg">{post.body}</div>

      {/* BLG-13: the author's public itinerary, when one is attached and still public. */}
      {post.itineraryId ? <AttachedItinerary itineraryId={post.itineraryId} /> : null}

      <div className="flex flex-wrap items-center gap-3 border-y border-border py-4">
        <Button variant={post.likedByMe ? "secondary" : "outline"} disabled={pending} onClick={() => void toggleLike()}><ThumbsUpIcon />{post.likedByMe ? t("post.unlike") : t("post.like")}</Button>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><HeartIcon aria-hidden="true" />{t("counts.likes", { count: post.likeCount })}</span>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><MessageCircleIcon aria-hidden="true" />{t("counts.comments", { count: post.commentCount })}</span>
      </div>

      <section className="flex flex-col gap-5" aria-labelledby="comments-title">
        <h2 id="comments-title" className="font-heading text-2xl font-semibold">{t("comments.title", { count: post.commentCount })}</h2>
        <form onSubmit={(event) => void submitComment(event)} className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor="comment-body">{t("comments.addLabel")}</FieldLabel>
            <Textarea id="comment-body" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} rows={3} disabled={pending} placeholder={t("comments.placeholder")} />
            <FieldDescription>{t("comments.characterCount", { count: draft.length })}</FieldDescription>
            <FieldError />
          </Field>
          <Button type="submit" className="w-fit" disabled={pending || !draft.trim()}><SendIcon />{t("comments.submit")}</Button>
        </form>
        {comments.length ? <ol className="flex flex-col gap-3">
          {comments.map((comment) => {
            const ownsComment = viewer?.id === comment.author.id;
            return <li key={comment.id}>
              <Card className="border border-border py-0"><CardContent className="flex flex-col gap-3 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-2">
                    {comment.author.id ? <Link href={communityRoutes.author(comment.author.id)} className="font-medium text-foreground hover:underline"><bdi>{comment.author.name}</bdi></Link> : <bdi>{comment.author.name}</bdi>}
                    <time dateTime={comment.createdAt} className="font-mono" dir="ltr">{formatDate(comment.createdAt, locale)}</time>
                    {comment.edited ? <span>{t("comments.edited")}</span> : null}
                    {comment.moderationState && comment.moderationState !== "VISIBLE" ? <span className="rounded-full border border-border px-2 py-0.5">{t(`moderation.${comment.moderationState}`)}</span> : null}
                  </div>
                  {!ownsComment ? <ReportAction targetType="COMMENT" targetId={comment.id} label={t("report.open")} /> : null}
                </div>
                {editing === comment.id ? <div className="flex flex-col gap-2">
                  <Textarea value={editBody} onChange={(event) => setEditBody(event.target.value)} maxLength={500} rows={3} disabled={pending} aria-label={t("comments.editLabel")} />
                  <div className="flex gap-2"><Button size="sm" disabled={pending || !editBody.trim()} onClick={() => void saveComment(comment)}>{t("comments.save")}</Button><Button size="sm" variant="outline" disabled={pending} onClick={() => setEditing(null)}>{t("common.cancel")}</Button></div>
                </div> : <p className="whitespace-pre-wrap text-sm leading-6">{comment.body}</p>}
                {ownsComment && editing !== comment.id ? <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => { setEditing(comment.id); setEditBody(comment.body); }}><PencilIcon />{t("comments.edit")}</Button>
                  <ConfirmDialog title={t("comments.deleteTitle")} description={t("comments.deleteDescription")} confirmLabel={t("comments.delete")} cancelLabel={t("common.cancel")} onConfirm={() => deleteComment(comment)} trigger={<Button size="sm" variant="ghost"><Trash2Icon />{t("comments.delete")}</Button>} />
                </div> : null}
              </CardContent></Card>
            </li>;
          })}
        </ol> : <p className="rounded-xl border border-border p-6 text-sm text-muted-foreground">{t("comments.empty")}</p>}
        {commentsMeta ? <Pager meta={commentsMeta} label={t("comments.pagesLabel")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: commentsMeta.page, total: commentsMeta.totalPages })} hrefFor={(nextPage) => ({ pathname: communityRoutes.post(post.id), query: nextPage > 1 ? { commentsPage: nextPage } : {} })} /> : null}
      </section>
    </article>
  );
}
