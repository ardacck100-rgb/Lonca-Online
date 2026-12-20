/**
 * Şablona özel ek karakter alanları (ör. Irk, Krallık). Form bu tanımdan çizilir;
 * doğrulama veritabanında (private.clean_attributes) aynı tanımla yapılır.
 */
type BaseField = {
  /** `characters.attributes` içindeki anahtar. Değiştirilmemeli. */
  key: string;
  label: string;
  required?: boolean;
};

export type SelectField = BaseField & {
  type: "select";
  options: { value: string; label: string }[];
};
export type TextField = BaseField & { type: "text"; maxLength?: number };
export type NumberField = BaseField & { type: "number"; min?: number; max?: number };

export type MemberFieldDefinition = SelectField | TextField | NumberField;

export type CharacterAttributes = Record<string, string | number>;

/** Gösterim için: kayıtlı değeri okunur etikete çevirir (select için seçenek etiketi). */
export function formatAttribute(field: MemberFieldDefinition, value: string | number | undefined) {
  if (value === undefined || value === "") return null;
  if (field.type === "select") return field.options.find((o) => o.value === value)?.label ?? String(value);
  return String(value);
}
