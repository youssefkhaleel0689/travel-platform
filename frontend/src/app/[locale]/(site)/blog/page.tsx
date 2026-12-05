// Placeholder: Fares (D2) replaces this page
import { getTranslations } from "next-intl/server";
import { Newspaper } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default async function BlogPage() {
  const tNav = await getTranslations("Nav");
  const t = await getTranslations("Placeholder");

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-24">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Newspaper />
          </EmptyMedia>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{tNav("blog")}</h1>
          <EmptyTitle>{t("title")}</EmptyTitle>
          <EmptyDescription>{t("description")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
