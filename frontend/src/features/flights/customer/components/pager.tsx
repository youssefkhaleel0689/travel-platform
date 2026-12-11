// The shared Pager (src/components/common/pager.tsx) with the Flights.common texts, so the
// flight pages keep their imports and props.

import { useTranslations } from "next-intl";
import { Pager as SharedPager } from "@/components/common/pager";
import { Link } from "@/i18n/navigation";
import type { PageMeta } from "../lib/types";

type Href = React.ComponentProps<typeof Link>["href"];

type PagerProps = {
  meta: PageMeta;
  /** Where page N of this list is. */
  hrefFor: (page: number) => Href;
  /** Names the list for screen readers, e.g. "Outbound flights pages". */
  label: string;
};

export function Pager({ meta, hrefFor, label }: PagerProps) {
  const t = useTranslations("Flights.common");

  return (
    <SharedPager
      meta={meta}
      hrefFor={hrefFor}
      label={label}
      previousLabel={t("previous")}
      nextLabel={t("next")}
      pageLabel={t("pageOf", { page: meta.page, total: meta.totalPages })}
    />
  );
}
