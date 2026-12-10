"use client";

// Every account (ACC-14): search by name or email, filter by role and status, pages of 10
// (GEN-05), with name, email, role, status and registration date. Each row's menu suspends or
// reactivates the account (ACC-16, ACC-15 for moderators) and resets its password (ACC-07a),
// each confirmed first (GEN-03). Admin accounts and the admin's own row get no actions: the
// backend refuses them (CANNOT_TARGET_ADMIN, CANNOT_TARGET_SELF), and neither does an account
// its owner deactivated (ACCOUNT_DEACTIVATED).

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  KeyRoundIcon,
  MoreHorizontalIcon,
  SearchIcon,
  UserCheckIcon,
  UserPlusIcon,
  UserXIcon,
  UsersIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Pager } from "@/components/common/pager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import type { Page } from "@/lib/api";
import {
  ROLES,
  STATUSES,
  getAccounts,
  getOwnAccountId,
  reactivateAccount,
  resetPassword,
  suspendAccount,
  type AccountStatus,
  type AdminAccount,
  type Role,
} from "../lib/api";
import {
  errorCodeOf,
  isForbidden,
  isSignInError,
  type AdminAccountErrorCode,
} from "../lib/errors";
import { accountsHref, adminAccountRoutes, type AccountListQuery } from "../lib/routes";
import { AccessState, LoadError, TemporaryPasswordDialog } from "./admin-shared";

/** Select has no empty value, so "any role" / "any status" get their own. */
const ANY = "any";

type ListState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "forbidden" }
  | { kind: "error"; code: AdminAccountErrorCode }
  | { kind: "loaded"; data: Page<AdminAccount>; ownId: string };

type PendingAction = { kind: "suspend" | "reactivate" | "reset"; account: AdminAccount };

export function AccountsList({ query }: { query: AccountListQuery }) {
  const t = useTranslations("AdminAccounts.list");
  const tErrors = useTranslations("AdminAccounts.errors");
  const [state, setState] = useState<ListState>({ kind: "loading" });
  const [action, setAction] = useState<PendingAction | null>(null);
  const [temporary, setTemporary] = useState<{ email: string; password: string } | null>(null);
  const { search, role, status, page } = query;

  const load = useCallback(() => {
    let active = true;
    Promise.all([getAccounts({ search, role, status, page }), getOwnAccountId()])
      .then(([data, ownId]) => {
        if (active) setState({ kind: "loaded", data, ownId });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) setState({ kind: "signedOut" });
        else if (isForbidden(error)) setState({ kind: "forbidden" });
        else setState({ kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [search, role, status, page]);

  useEffect(() => load(), [load]);

  if (state.kind === "signedOut" || state.kind === "forbidden") {
    const here = accountsHref(query);
    const qs = new URLSearchParams(here.query).toString();
    return <AccessState kind={state.kind} returnTo={qs ? `${here.pathname}?${qs}` : here.pathname} />;
  }

  function replaceRow(updated: AdminAccount) {
    setState((current) =>
      current.kind === "loaded"
        ? {
            ...current,
            data: {
              ...current.data,
              items: current.data.items.map((item) => (item.id === updated.id ? updated : item)),
            },
          }
        : current,
    );
  }

  async function runAction() {
    if (!action) return;
    const { kind, account } = action;
    try {
      if (kind === "reset") {
        const result = await resetPassword(account.id);
        setTemporary({ email: result.email, password: result.temporaryPassword });
        replaceRow({ ...account, mustChangePassword: true });
      } else {
        const updated =
          kind === "suspend" ? await suspendAccount(account.id) : await reactivateAccount(account.id);
        replaceRow(updated);
        toast.success(t(kind === "suspend" ? "suspended" : "reactivated", { name: updated.name }));
      }
      setAction(null);
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
      throw error;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Filters query={query} />
        <Button asChild variant="outline">
          <Link href={adminAccountRoutes.newModerator}>
            <UserPlusIcon data-icon="inline-start" />
            {t("newModerator")}
          </Link>
        </Button>
      </div>

      {state.kind === "loading" ? (
        <Skeleton className="h-96 rounded-xl" aria-label={t("loading")} />
      ) : state.kind === "error" ? (
        <LoadError code={state.code} onRetry={() => load()} />
      ) : state.data.items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("count", { count: state.data.meta.totalItems })}
          </p>
          <AccountsTable
            accounts={state.data.items}
            ownId={state.ownId}
            onAction={setAction}
          />
          <Pager
            meta={state.data.meta}
            hrefFor={(target) => accountsHref({ ...query, page: target })}
            label={t("pager.label")}
            previousLabel={t("pager.previous")}
            nextLabel={t("pager.next")}
            pageLabel={t("pager.page", {
              page: state.data.meta.page,
              total: state.data.meta.totalPages,
            })}
          />
        </>
      )}

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open) setAction(null);
        }}
        variant={action?.kind === "reactivate" ? "default" : "destructive"}
        title={action ? t(`confirm.${action.kind}.title`) : ""}
        description={
          action
            ? t.rich(`confirm.${action.kind}.description`, {
                name: action.account.name,
                email: action.account.email,
                bdi: (chunks) => <bdi>{chunks}</bdi>,
              })
            : ""
        }
        confirmLabel={action ? t(`confirm.${action.kind}.action`) : ""}
        onConfirm={runAction}
      />
      <TemporaryPasswordDialog value={temporary} onClose={() => setTemporary(null)} />
    </div>
  );
}

function Filters({ query }: { query: AccountListQuery }) {
  const t = useTranslations("AdminAccounts.list");
  const tSummary = useTranslations("AdminAccounts");
  const router = useRouter();
  const [search, setSearch] = useState(query.search ?? "");
  const [role, setRole] = useState<string>(query.role ?? ANY);
  const [status, setStatus] = useState<string>(query.status ?? ANY);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(
      accountsHref({
        search: search.trim() || undefined,
        role: role === ANY ? undefined : (role as Role),
        status: status === ANY ? undefined : (status as AccountStatus),
        page: 1,
      }),
    );
  }

  return (
    <form
      role="search"
      onSubmit={onSubmit}
      aria-label={t("filtersLabel")}
      className="flex flex-wrap items-end gap-3"
    >
      <Field className="w-64">
        <FieldLabel htmlFor="accounts-search">{t("search")}</FieldLabel>
        <Input
          id="accounts-search"
          type="search"
          value={search}
          maxLength={100}
          placeholder={t("searchPlaceholder")}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      <Field className="w-48">
        <FieldLabel htmlFor="accounts-role">{t("role")}</FieldLabel>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger id="accounts-role" className="w-full data-[size=default]:h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{t("anyRole")}</SelectItem>
            {ROLES.map((value) => (
              <SelectItem key={value} value={value}>
                {tSummary(`roles.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field className="w-44">
        <FieldLabel htmlFor="accounts-status">{t("status")}</FieldLabel>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger id="accounts-status" className="w-full data-[size=default]:h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{t("anyStatus")}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {tSummary(`statuses.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Button type="submit" variant="secondary">
        <SearchIcon data-icon="inline-start" />
        {t("apply")}
      </Button>
    </form>
  );
}

type AccountsTableProps = {
  accounts: AdminAccount[];
  ownId: string;
  onAction: (action: PendingAction) => void;
};

function AccountsTable({ accounts, ownId, onAction }: AccountsTableProps) {
  const t = useTranslations("AdminAccounts.list");
  const tSummary = useTranslations("AdminAccounts");
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", numberingSystem: "latn" });

  return (
    // relative: the sr-only header text is absolutely positioned and must stay inside this
    // scroll box, or it widens the whole page.
    <div className="relative overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[820px] text-sm">
        <caption className="sr-only">{t("caption")}</caption>
        <thead className="border-b border-border text-xs tracking-[0.08em] text-muted-foreground uppercase">
          <tr>
            <th scope="col" className="px-4 py-3 text-start font-semibold">
              {t("columns.name")}
            </th>
            <th scope="col" className="px-4 py-3 text-start font-semibold">
              {t("columns.role")}
            </th>
            <th scope="col" className="px-4 py-3 text-start font-semibold">
              {t("columns.status")}
            </th>
            <th scope="col" className="px-4 py-3 text-start font-semibold">
              {t("columns.registered")}
            </th>
            <th scope="col" className="px-4 py-3 text-end font-semibold">
              <span className="sr-only">{t("columns.actions")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => {
            const own = account.id === ownId;
            const manageable =
              !own && account.role !== "ADMIN" && account.status !== "DEACTIVATED";
            return (
              <tr key={account.id} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3 align-top">
                  <p className="font-medium">
                    <bdi>{account.name}</bdi>
                    {own ? (
                      <span className="ms-2 text-xs text-muted-foreground">{t("you")}</span>
                    ) : null}
                  </p>
                  <p dir="ltr" className="text-start text-xs text-muted-foreground">
                    {account.email}
                  </p>
                </td>
                <td className="px-4 py-3 align-top">{tSummary(`roles.${account.role}`)}</td>
                <td className="px-4 py-3 align-top">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">{tSummary(`statuses.${account.status}`)}</Badge>
                    {account.mustChangePassword ? (
                      <Badge variant="secondary">{t("mustChangePassword")}</Badge>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3 align-top whitespace-nowrap">
                  <time dateTime={account.createdAt}>{date.format(new Date(account.createdAt))}</time>
                </td>
                <td className="px-4 py-3 text-end align-top">
                  {manageable ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t("actionsFor", { name: account.name })}
                        >
                          <MoreHorizontalIcon />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {account.status === "ACTIVE" ? (
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => onAction({ kind: "suspend", account })}
                          >
                            <UserXIcon />
                            {t("suspend")}
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onSelect={() => onAction({ kind: "reactivate", account })}>
                            <UserCheckIcon />
                            {t("reactivate")}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onSelect={() => onAction({ kind: "reset", account })}>
                          <KeyRoundIcon />
                          {t("resetPassword")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
