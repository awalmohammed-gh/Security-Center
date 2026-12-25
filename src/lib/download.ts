/** Saves text as a file on this device. Nothing is sent anywhere. */
export function downloadText(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Browsers read the file right after the click, so it is released a little later.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
