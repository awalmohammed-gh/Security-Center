type Value = string | number;

/**
 * One value for a CSV file. A spreadsheet runs text that starts with one of
 * these signs as a formula, and parts of the text come from attackers. The
 * apostrophe makes it plain text again.
 */
function cell(value: Value): string {
  if (typeof value === "number") return String(value);
  const text = /^\s*[=+\-@]|^[\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const toCsv = (columns: string[], rows: Value[][]): string =>
  [columns, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
