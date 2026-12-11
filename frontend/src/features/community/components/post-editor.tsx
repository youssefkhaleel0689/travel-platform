"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeftIcon, LoaderCircleIcon, SaveIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/common/state-panels";
import { apiFetch } from "@/lib/api";
import { Link, useRouter } from "@/i18n/navigation";
import { communityRoutes } from "../lib/routes";
import { communityErrorCode, type CommunityErrorCode } from "../lib/errors";
import type { PostDetail } from "../lib/types";
import { MediaUploadField } from "@/features/shared/media/media-upload-field";
import type { UploadedMedia } from "@/features/shared/media/types";
import { ItineraryAttachField } from "./itinerary-attach-field";

type PostEditorProps = { postId?: string };

export function PostEditor({ postId }: PostEditorProps) {
  const t = useTranslations("Community");
  const router = useRouter();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [images, setImages] = useState<UploadedMedia[]>([]);
  const [loading, setLoading] = useState(Boolean(postId));
  const [loadError, setLoadError] = useState<CommunityErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  // Loads the post being edited (nothing for a new post).
  const fetchData = useCallback(async () => {
    if (!postId) return;
    try {
      const detail = await apiFetch<PostDetail>(`/api/posts/${encodeURIComponent(postId)}`);
      if (!detail.isAuthor) {
        setLoadError("FORBIDDEN");
        return;
      }
      setPost(detail);
      setTitle(detail.title);
      setBody(detail.body);
      setTagsText(detail.tags.join(", "));
      setStatus(detail.status);
      setImages(detail.images);
      setLoadError(null);
    } catch (cause) {
      setLoadError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [postId]);

  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const tags = [...new Set(tagsText.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
    if (tags.length > 5 || tags.some((tag) => tag.length > 30)) return;
    setPending(true);
    try {
      if (!postId) {
        const created = await apiFetch<PostDetail>("/api/posts", {
          method: "POST",
          body: JSON.stringify({ title: title.trim(), body: body.trim(), tags, status }),
        });
        toast.success(t("editor.created"));
        router.push(communityRoutes.edit(created.id));
      } else {
        const updated = await apiFetch<PostDetail>(`/api/posts/${encodeURIComponent(postId)}`, {
          method: "PATCH",
          body: JSON.stringify({ title: title.trim(), body: body.trim(), tags, status }),
        });
        setPost(updated);
        setImages(updated.images);
        toast.success(t("editor.saved"));
        router.push(communityRoutes.post(updated.id));
      }
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
    } finally {
      setPending(false);
    }
  }

  if (loading) return <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-10"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-56 w-full" /></div>;
  if (loadError) return <div className="mx-auto w-full max-w-3xl px-4 py-12"><ErrorState title={t("states.errorTitle")} description={t(`errors.${loadError}`)} /></div>;

  const enteredTags = tagsText.split(",").map((tag) => tag.trim()).filter(Boolean);
  const invalidTags = enteredTags.length > 5 || enteredTags.some((tag) => tag.length > 30);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6 md:py-16">
      <Button asChild variant="ghost" className="w-fit"><Link href={communityRoutes.feed}><ArrowLeftIcon className="rtl:rotate-180" />{t("post.backToFeed")}</Link></Button>
      <header className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{postId ? t("editor.editTitle") : t("editor.newTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("editor.description")}</p>
      </header>
      <form onSubmit={(event) => void save(event)} className="flex flex-col gap-6">
        <Field>
          <FieldLabel htmlFor="post-title">{t("editor.titleLabel")}</FieldLabel>
          <Input id="post-title" required maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} disabled={pending} />
          <FieldDescription>{t("editor.titleCount", { count: title.length })}</FieldDescription>
          <FieldError />
        </Field>
        <Field>
          <FieldLabel htmlFor="post-body">{t("editor.bodyLabel")}</FieldLabel>
          <Textarea id="post-body" required maxLength={20000} rows={12} value={body} onChange={(event) => setBody(event.target.value)} disabled={pending} />
          <FieldDescription>{t("editor.bodyCount", { count: body.length })}</FieldDescription>
          <FieldError />
        </Field>
        <Field>
          <FieldLabel htmlFor="post-tags">{t("editor.tagsLabel")}</FieldLabel>
          <Input id="post-tags" value={tagsText} onChange={(event) => setTagsText(event.target.value)} placeholder={t("editor.tagsPlaceholder")} disabled={pending} />
          <FieldDescription>{t("editor.tagsHelp")}</FieldDescription>
          <FieldError>{invalidTags ? t("editor.tooManyTags") : undefined}</FieldError>
        </Field>
        {postId && post ? <MediaUploadField target={{ type: "POST", id: post.id }} value={images} onChange={setImages} disabled={pending} /> : (
          <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">{t("editor.saveBeforeImages")}</p>
        )}
        {/* BLG-13: attaching needs the post's id, so it is offered once the post is saved. */}
        {postId && post ? <ItineraryAttachField post={post} onChange={setPost} disabled={pending} /> : (
          <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">{t("editor.itinerary.saveFirst")}</p>
        )}
        <Field>
          <FieldLabel htmlFor="post-status">{t("editor.statusLabel")}</FieldLabel>
          <select id="post-status" value={status} onChange={(event) => setStatus(event.target.value as "DRAFT" | "PUBLISHED")} disabled={pending} className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground">
            <option value="DRAFT">{t("post.status.DRAFT")}</option>
            <option value="PUBLISHED">{t("post.status.PUBLISHED")}</option>
          </select>
          <FieldError />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending || !title.trim() || !body.trim() || invalidTags}>{pending ? <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" /> : <SaveIcon />}{t("editor.save")}</Button>
          <Button asChild type="button" variant="outline"><Link href={postId ? communityRoutes.post(postId) : communityRoutes.feed}>{t("common.cancel")}</Link></Button>
        </div>
      </form>
    </div>
  );
}
