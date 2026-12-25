"use client";

import { useQuery } from "@tanstack/react-query";
import { AppWindow, Radio, MonitorSmartphone, Search, SearchX, ShieldAlert, UserRound, X, type LucideIcon } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AppName } from "@/components/security/application";
import { IconButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { queries, useScope } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { cn } from "@/lib/cn";
import type { SearchKind } from "@/services/contracts";
import { usePreview, type RecordRef } from "@/state/preview";
import { NAVIGATION } from "./navigation";
import { useScopeName } from "./scope-selector";

const KINDS: Record<SearchKind, { title: string; icon: LucideIcon }> = {
  application: { title: "Applications", icon: AppWindow },
  incident: { title: "Security incidents", icon: ShieldAlert },
  account: { title: "Accounts", icon: UserRound },
  session: { title: "Sessions", icon: MonitorSmartphone },
  event: { title: "Security events", icon: Radio },
};

const PAGES = NAVIGATION.flatMap(({ group, items }) => items.map((item) => ({ ...item, group })));

interface Option {
  key: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  /** Said when it is not clear from the scope. */
  applicationId?: string;
  target: { page: Route } | { record: RecordRef };
}

interface Group {
  title: string;
  total: number;
  options: Option[];
}

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocus(inputRef);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(
            "fixed inset-x-0 top-0 z-50 mx-auto flex h-dvh animate-pop-in flex-col bg-surface outline-none",
            "sm:top-[10vh] sm:h-auto sm:max-h-[70vh] sm:max-w-2xl sm:rounded-xl sm:border sm:border-line sm:shadow-pop",
          )}
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          {/* Mounted per opening, so every search starts empty. */}
          <SearchBox inputRef={inputRef} onClose={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchBox({ inputRef, onClose }: { inputRef: React.RefObject<HTMLInputElement | null>; onClose: () => void }) {
  const id = useId();
  const router = useRouter();
  const show = usePreview((state) => state.show);
  const { scope } = useScope();
  const { name: scopeName } = useScopeName();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);

  const typed = text.trim();
  const settled = useDebounced(typed, 200);
  const query = useQuery(queries.search(scope, settled));
  const searching = typed.length > 1;
  // Results of an earlier text are not offered: Enter would open the wrong record.
  const current = searching && settled === typed && !query.isPlaceholderData;
  const loading = searching && !query.error && (!current || query.isPending);

  const words = typed.toLowerCase();
  const pages = PAGES.filter(({ title, group }) => `${title} ${group}`.toLowerCase().includes(words));
  const groups: Group[] = [
    {
      title: "Pages",
      total: pages.length,
      options: pages.map(({ path, title, group, icon }) => ({
        key: path,
        icon,
        title,
        detail: group,
        target: { page: path },
      })),
    },
    ...((current && query.data) || []).map(({ kind, total, hits }) => ({
      title: KINDS[kind].title,
      total,
      options: hits.map((hit) => ({
        key: `${kind}-${hit.id}`,
        icon: KINDS[kind].icon,
        title: hit.title,
        detail: hit.detail,
        applicationId: scope === "all" && kind !== "application" ? hit.applicationId : undefined,
        target: { record: { kind, id: hit.id, applicationId: hit.applicationId } },
      })),
    })),
  ].filter(({ options }) => options.length > 0);
  const options = groups.flatMap((group) => group.options);
  const activeKey = options[active]?.key;

  function choose({ target }: Option) {
    onClose();
    if ("page" in target) router.push(target.page);
    else show(target.record);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    const last = options.length - 1;
    const next = {
      ArrowDown: active >= last ? 0 : active + 1,
      ArrowUp: active <= 0 ? last : active - 1,
    }[event.key];
    if (next !== undefined && last >= 0) {
      event.preventDefault();
      setActive(next);
      document.getElementById(`${id}-${options[next].key}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && options[active]) {
      event.preventDefault();
      choose(options[active]);
    }
  }

  const found = groups.reduce((sum, { total }) => sum + total, 0);
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-line pr-2 pl-4">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <input
          ref={inputRef}
          role="combobox"
          aria-label={`Search in ${scopeName}`}
          aria-expanded={options.length > 0}
          aria-controls={`${id}-results`}
          aria-activedescendant={activeKey ? `${id}-${activeKey}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder="Application, incident, account, session, address…"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-13 min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted pointer-coarse:text-base"
        />
        <Dialog.Close asChild>
          <IconButton icon={X} label="Close search" />
        </Dialog.Close>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <div id={`${id}-results`} role="listbox" aria-label="Results">
          {groups.map((group) => (
            <ResultGroup key={group.title} id={id} group={group}>
              {group.options.map((option) => (
                <ResultOption
                  key={option.key}
                  id={`${id}-${option.key}`}
                  option={option}
                  active={option.key === activeKey}
                  onPoint={() => setActive(options.indexOf(option))}
                  onChoose={() => choose(option)}
                />
              ))}
            </ResultGroup>
          ))}
        </div>
        {loading && <Skeleton className="m-2 h-24 rounded-md" />}
        {searching && query.error && (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
        )}
        {!loading && !query.error && options.length === 0 && (
          <EmptyState icon={SearchX} title={`Nothing found for “${typed}”`}>
            Only records of {scopeName} were searched. Try an address, an identifier or part of a name.
          </EmptyState>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap justify-between gap-x-4 border-t border-line px-4 py-2 text-caption text-muted">
        <span>
          Searching in <span className="font-medium text-secondary">{scopeName}</span>, simulated records
        </span>
        <span aria-hidden className="hidden pointer-fine:inline">
          ↑↓ to move, Enter to open, Esc to close
        </span>
        <span role="status" className="sr-only">
          {searching && !loading && !query.error && (found === 1 ? "1 result" : `${found} results`)}
        </span>
      </div>
    </>
  );
}

function ResultGroup({ id, group, children }: { id: string; group: Group; children: ReactNode }) {
  const { title, total, options } = group;
  const titleId = `${id}-${title.replaceAll(" ", "-")}`;
  return (
    <div role="group" aria-labelledby={titleId} className="pb-1">
      <div id={titleId} className="flex justify-between gap-4 px-2 pt-2 pb-1 text-label text-muted">
        {title}
        {total > options.length && (
          <span>
            first {options.length} of {total}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

interface ResultOptionProps {
  id: string;
  option: Option;
  active: boolean;
  onPoint: () => void;
  onChoose: () => void;
}

/** Not focusable: focus stays in the text field, which points to the active result. */
function ResultOption({ id, option, active, onPoint, onChoose }: ResultOptionProps) {
  const { icon: Icon, title, detail, applicationId } = option;
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      onPointerMove={() => !active && onPoint()}
      onPointerDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className={cn(
        "flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-data pointer-coarse:min-h-11",
        active && "bg-hover ring-1 ring-line-strong ring-inset",
      )}
    >
      <Icon className="size-4 shrink-0 text-secondary" aria-hidden />
      <span className="grid min-w-0 flex-1">
        <span className="truncate">{title}</span>
        <span className="truncate text-caption text-muted">{detail}</span>
      </span>
      {applicationId && <AppName id={applicationId} className="shrink-0 text-caption text-secondary max-sm:hidden" />}
    </div>
  );
}
