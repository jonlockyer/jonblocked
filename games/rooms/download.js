// A saved copy must never serve its own embedded build as an update.
document.addEventListener("click", async (event) => {
  const link = event.target.closest("a[data-latest-offline]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.ariaBusy === "true") return;
  link.ariaBusy = "true";
  const label = link.textContent;
  link.textContent = "Getting latest build…";
  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/jonlockyer/jonblocked/main/Jonblocked-Offline.html?update=" + Date.now(),
      { cache: "no-store", credentials: "omit" },
    );
    if (!response.ok) throw Error();
    const blob = await response.blob();
    if (!/<!doctype html>/i.test(await blob.slice(0, 1024).text())) throw Error();
    const save = document.createElement("a");
    save.download = "Jonblocked-Offline.html";
    save.href = URL.createObjectURL(blob);
    document.body.append(save);
    save.click();
    save.remove();
    setTimeout(() => URL.revokeObjectURL(save.href), 60000);
    link.textContent = label;
  } catch {
    link.textContent = "Download failed · Save from GitHub ↗";
    link.removeAttribute("data-latest-offline");
  } finally {
    link.ariaBusy = "false";
  }
});
