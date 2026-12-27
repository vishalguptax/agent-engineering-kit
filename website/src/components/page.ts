// @ts-nocheck: plain browser code, shared with the pages' own markup.
const status = document.createElement("p");
status.className = "sr-only";
status.setAttribute("role", "status");
document.body.append(status);

for (const button of document.querySelectorAll(".copy")) {
  const label = button.textContent;
  const code = button.closest(".cmd, .way").querySelector("code");
  let reset;
  button.addEventListener("click", async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
      status.textContent = "Copied to the clipboard.";
    } catch {
      getSelection().selectAllChildren(code);
      button.textContent = "Selected";
      status.textContent = "Couldn't copy. The text is selected: press Ctrl+C or Command+C.";
    }
    reset = setTimeout(() => (button.textContent = label), 2000);
  });
}

for (const box of document.querySelectorAll(".get")) {
  const tabs = [...box.querySelectorAll(".pick button")];
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      for (const other of tabs) other.setAttribute("aria-pressed", other === tab);
      for (const way of box.querySelectorAll(".way")) way.hidden = way.dataset.way !== tab.dataset.way;
    });
  }
  const more = box.querySelector(".more");
  more.addEventListener("click", () => {
    const open = box.querySelector(".prompt").classList.toggle("open");
    more.setAttribute("aria-expanded", open);
    more.textContent = open ? "Show less" : "Show full prompt";
  });
}
