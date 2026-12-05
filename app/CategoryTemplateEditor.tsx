import { useState } from "react";
import { editorFields, validWeeklyTarget, type CategoryTemplate, type CommitmentType, type EditorField } from "./taskStore/commitments";

export function CategoryTemplateEditor({ template, onSave }: {
  template: CategoryTemplate;
  onSave: (template: CategoryTemplate) => Promise<boolean>;
}) {
  const [type, setType] = useState(template.type);
  const [fields, setFields] = useState(template.fields);
  const [target, setTarget] = useState(template.weeklyTarget?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const hours = target.trim() ? Number(target) : null;
  return <fieldset disabled={saving} className="grid min-w-0 gap-3 pt-2">
    <label className="grid min-w-0 gap-1 text-xs">Default commitment
      <select value={type} onChange={(event) => setType(event.target.value as CommitmentType)} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white p-2 text-base">
        <option value="task">Task</option><option value="ongoing">Ongoing activity</option>
      </select>
    </label>
    <div role="group" aria-label="Visible editor fields" className="flex flex-wrap gap-2">
      {(Object.entries(editorFields) as [EditorField, string][]).map(([field, label]) => (
        <label key={field} className="flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs">
          <input type="checkbox" checked={fields.includes(field)}
            onChange={(event) => setFields(event.target.checked ? [...fields, field] : fields.filter((item) => item !== field))} />{label}
        </label>
      ))}
    </div>
    <label className="grid min-w-0 gap-1 text-xs">Default weekly target (hours)
      <input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)}
        placeholder="No target" className="w-full min-w-0 rounded-lg border border-slate-200 bg-white p-2 text-base" />
    </label>
    <button type="button" disabled={saving || (hours !== null && !validWeeklyTarget(hours))}
      className="w-fit rounded-full bg-slate-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
      onClick={async () => {
        setSaving(true);
        try {
          setMessage(await onSave({ type, fields, weeklyTarget: hours }) ? "Saved" : "Could not save template. Try again.");
        } catch { setMessage("Could not save template. Try again."); }
        finally { setSaving(false); }
      }}>Save template</button>
    {message ? <p role="status" className="text-xs">{message}</p> : null}
  </fieldset>;
}
