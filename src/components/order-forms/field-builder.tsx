"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { FIELD_TYPES, type OrderFormFieldValues } from "@/lib/validations/order-forms";

const FIELD_TYPE_LABEL: Record<string, string> = {
  text: "Teks",
  email: "Email",
  phone: "Telepon",
  textarea: "Teks panjang",
  number: "Angka",
  select: "Pilihan (dropdown)",
  checkbox: "Checkbox",
};

let localIdCounter = 0;
function nextLocalId() {
  localIdCounter += 1;
  return `new-${Date.now()}-${localIdCounter}`;
}

/**
 * Add/edit/delete/reorder UI for order form custom fields. Fully controlled
 * from the parent (OrderFormEditor) so the parent can serialize the current
 * fields to a hidden "fields_json" input on submit and feed the same array
 * into the live preview. No drag-and-drop library — reorder is up/down
 * buttons only, per spec.
 */
export function FieldBuilder({
  fields,
  onChange,
}: {
  fields: OrderFormFieldValues[];
  onChange: (fields: OrderFormFieldValues[]) => void;
}) {
  function addField() {
    onChange([
      ...fields,
      {
        id: nextLocalId(),
        label: "",
        fieldType: "text",
        name: "",
        placeholder: "",
        required: false,
        options: [],
        sortOrder: fields.length,
      },
    ]);
  }

  function updateField(index: number, patch: Partial<OrderFormFieldValues>) {
    onChange(fields.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  function removeField(index: number) {
    onChange(fields.filter((_, i) => i !== index).map((f, i) => ({ ...f, sortOrder: i })));
  }

  function moveField(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next.map((f, i) => ({ ...f, sortOrder: i })));
  }

  function updateOption(index: number, optionIndex: number, value: string) {
    const options = [...(fields[index].options ?? [])];
    options[optionIndex] = value;
    updateField(index, { options });
  }

  function addOption(index: number) {
    updateField(index, { options: [...(fields[index].options ?? []), ""] });
  }

  function removeOption(index: number, optionIndex: number) {
    updateField(index, {
      options: (fields[index].options ?? []).filter((_, i) => i !== optionIndex),
    });
  }

  return (
    <div className="space-y-4">
      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Belum ada kolom kustom. Tambahkan kalau kamu butuh info tambahan dari pelanggan.
        </p>
      )}

      {fields.map((field, index) => (
        <div key={field.id ?? index} className="space-y-3 rounded-lg border border-border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">Kolom #{index + 1}</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => moveField(index, -1)}
                disabled={index === 0}
                className="rounded-md border border-border px-2 py-1 text-xs text-ink disabled:opacity-40"
                aria-label="Pindahkan ke atas"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => moveField(index, 1)}
                disabled={index === fields.length - 1}
                className="rounded-md border border-border px-2 py-1 text-xs text-ink disabled:opacity-40"
                aria-label="Pindahkan ke bawah"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => removeField(index)}
                className="rounded-md border border-danger px-2 py-1 text-xs text-danger"
              >
                Hapus
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`field-label-${index}`}>Label</Label>
              <Input
                id={`field-label-${index}`}
                value={field.label}
                onChange={(e) => updateField(index, { label: e.target.value })}
                placeholder="Contoh: Ukuran Baju"
              />
            </div>
            <div>
              <Label htmlFor={`field-name-${index}`}>Nama kolom</Label>
              <Input
                id={`field-name-${index}`}
                value={field.name}
                onChange={(e) => updateField(index, { name: e.target.value.toLowerCase() })}
                placeholder="ukuran_baju"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`field-type-${index}`}>Tipe</Label>
              <Select
                id={`field-type-${index}`}
                value={field.fieldType}
                onChange={(e) =>
                  updateField(index, { fieldType: e.target.value as OrderFormFieldValues["fieldType"] })
                }
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {FIELD_TYPE_LABEL[t]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor={`field-placeholder-${index}`}>Placeholder (opsional)</Label>
              <Input
                id={`field-placeholder-${index}`}
                value={field.placeholder ?? ""}
                onChange={(e) => updateField(index, { placeholder: e.target.value })}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={field.required}
              onChange={(e) => updateField(index, { required: e.target.checked })}
              className="h-4 w-4 rounded border-border"
            />
            Wajib diisi
          </label>

          {field.fieldType === "select" && (
            <div className="space-y-2 rounded-lg bg-muted p-3">
              <p className="text-xs font-medium text-muted-foreground">Opsi pilihan</p>
              {(field.options ?? []).map((opt, optionIndex) => (
                <div key={optionIndex} className="flex items-center gap-2">
                  <Input
                    value={opt}
                    onChange={(e) => updateOption(index, optionIndex, e.target.value)}
                    placeholder={`Opsi ${optionIndex + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => removeOption(index, optionIndex)}
                    className="shrink-0 text-xs text-danger"
                  >
                    Hapus
                  </button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => addOption(index)}>
                + Tambah Opsi
              </Button>
            </div>
          )}
        </div>
      ))}

      <Button type="button" variant="secondary" onClick={addField} disabled={fields.length >= 30}>
        + Tambah Kolom Kustom
      </Button>
    </div>
  );
}
