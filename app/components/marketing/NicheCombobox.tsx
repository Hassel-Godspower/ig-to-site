"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { NICHE_BLUEPRINTS } from "@/lib/nicheBlueprints";

const OPTIONS = NICHE_BLUEPRINTS.map((b) => ({
  id: b.id,
  label: b.label,
  group: b.group,
}));

type Props = {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  label?: string;
};

export function NicheCombobox({
  value,
  onChange,
  disabled,
  label = "Business type",
}: Props) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = OPTIONS.find((o) => o.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return OPTIONS;
    return OPTIONS.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.group.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="goke-combobox" ref={rootRef}>
      <label className="gk-field-label" htmlFor={`${listId}-input`}>
        {label}
      </label>
      <div className={`goke-combobox-field${open ? " open" : ""}`}>
        <input
          id={`${listId}-input`}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder={selected?.label || "Search business type…"}
          value={open ? query : selected?.label || ""}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              setQuery("");
            }
            if (e.key === "Enter" && filtered[0]) {
              e.preventDefault();
              onChange(filtered[0].id);
              setOpen(false);
              setQuery("");
            }
          }}
        />
        <button
          type="button"
          className="goke-combobox-toggle"
          aria-label="Toggle business type list"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
        >
          ▾
        </button>
      </div>
      {open && (
        <ul
          id={`${listId}-list`}
          role="listbox"
          className="goke-combobox-list"
        >
          {filtered.length === 0 && (
            <li className="goke-combobox-empty">No matches</li>
          )}
          {filtered.map((o) => (
            <li key={o.id} role="option" aria-selected={o.id === value}>
              <button
                type="button"
                className={o.id === value ? "active" : ""}
                onClick={() => {
                  onChange(o.id);
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span>{o.label}</span>
                <small>{o.group}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
