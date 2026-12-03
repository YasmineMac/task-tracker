import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { removeFocusGroup, type FocusConfig } from "./focusGroups";

export function FocusGroupManagement({ config, categories, onSave }: {
  config: FocusConfig;
  categories: { id: string; label: string }[];
  onSave: (draft: FocusConfig) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(config);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const names = draft.groups.map(({ name }) => name.trim().toLowerCase());
  const valid = names.every((name) => name && name !== "all") && new Set(names).size === names.length;
  const dirty = JSON.stringify(draft) !== JSON.stringify(config);
  const control = "grid h-9 w-8 shrink-0 place-items-center rounded-lg text-slate-600 disabled:opacity-30";
  function move(index: number, offset: number) {
    const groups = [...draft.groups];
    [groups[index], groups[index + offset]] = [groups[index + offset], groups[index]];
    setDraft({ ...draft, groups });
  }
  return (
    <fieldset disabled={saving} className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      {draft.groups.map(({ id, name }, index) => (
        <div key={id} className="flex min-w-0 items-center gap-1">
          <input aria-label={`Group ${index + 1} name`} value={name} maxLength={40}
            onChange={(event) => setDraft({ ...draft, groups: draft.groups.map((group) => group.id === id ? { id, name: event.target.value } : group) })}
            className="h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-base" />
          <button type="button" className={control} disabled={index === 0} aria-label={`Move ${name} up`} onClick={() => move(index, -1)}><ArrowUp size={15} aria-hidden /></button>
          <button type="button" className={control} disabled={index === draft.groups.length - 1} aria-label={`Move ${name} down`} onClick={() => move(index, 1)}><ArrowDown size={15} aria-hidden /></button>
          <button type="button" className={control} aria-label={`Delete ${name}`} onClick={() => setDraft(removeFocusGroup(draft, id))}><Trash2 size={15} aria-hidden /></button>
        </div>
      ))}
      <button type="button" className="inline-flex min-h-9 items-center gap-1 justify-self-start rounded-full bg-white px-3 text-xs font-medium"
        onClick={() => setDraft({ ...draft, groups: [...draft.groups, { id: crypto.randomUUID(), name: "" }] })}><Plus size={14} aria-hidden />Add group</button>
      {categories.map(({ id, label }) => (
        <label key={id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 border-t border-slate-200 pt-2">
          <span className="min-w-0 break-words text-xs font-medium">{label}</span>
          <select value={draft.assignments[id] ?? ""} className="h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-base"
            onChange={(event) => {
              const assignments = { ...draft.assignments };
              if (event.target.value) assignments[id] = event.target.value;
              else delete assignments[id];
              setDraft({ ...draft, assignments });
            }}>
            <option value="">Unassigned</option>
            {draft.groups.map((group) => <option key={group.id} value={group.id}>{group.name || "New group"}</option>)}
          </select>
        </label>
      ))}
      {!valid ? <p className="text-xs text-rose-700">Give each group a unique name. All is reserved.</p> : null}
      <button type="button" disabled={!valid || !dirty || saving} className="min-h-9 justify-self-start rounded-full bg-slate-900 px-3 text-xs font-medium text-white disabled:opacity-40"
        onClick={async () => {
          setSaving(true);
          setMessage("");
          const next = { ...draft, groups: draft.groups.map((group) => ({ ...group, name: group.name.trim() })) };
          try {
            if (await onSave(next)) { setDraft(next); setMessage("Saved"); }
            else setMessage("Could not save. If another device changed these groups, reload before editing again.");
          } finally {
            setSaving(false);
          }
        }}>Save Focus groups</button>
      {message ? <p role="status" className="text-xs text-slate-600">{message}</p> : null}
    </fieldset>
  );
}
