// The install commands: tabs by tool, opened on the one for the visitor's system, with a copy button each.
const system = /Win/.test(navigator.userAgentData?.platform ?? navigator.platform) ? "windows" : "unix";

for (const shell of document.querySelectorAll(".shell")) {
  const tabs = [...shell.querySelectorAll('[role="tab"]')];
  const open = (tab) => {
    for (const other of tabs) {
      other.setAttribute("aria-selected", other === tab);
      other.tabIndex = other === tab ? 0 : -1;
      document.getElementById(other.getAttribute("aria-controls")).hidden = other !== tab;
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => open(tab));
    tab.addEventListener("keydown", (event) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const next = tabs[(to + tabs.length) % tabs.length];
      open(next);
      next.focus();
    });
  });
  open(tabs.find((tab) => tab.dataset.system === system));

  for (const button of shell.querySelectorAll(".shell-copy")) {
    const code = button.parentElement.querySelector("code");
    let reset;
    button.addEventListener("click", async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = "Copied";
      } catch {
        getSelection().selectAllChildren(code);
        button.textContent = "Selected";
      }
      reset = setTimeout(() => (button.textContent = "Copy"), 1800);
    });
  }
}
