(() => {
  function initSidebar() {
    const sidebar = document.getElementById("noviaSidebar");
    const openButton = document.getElementById("sidebarOpen");
    const closeButton = document.getElementById("sidebarClose");
    const backdrop = document.getElementById("sidebarBackdrop");
    if (!sidebar || !openButton || !closeButton || !backdrop) {
      console.error("NOVIA sidebar: elemen menu tidak ditemukan.");
      return;
    }

    const open = () => {
      sidebar.classList.add("is-open");
      sidebar.setAttribute("aria-hidden", "false");
      openButton.setAttribute("aria-expanded", "true");
      backdrop.hidden = false;
      document.body.classList.add("sidebar-visible");
    };

    const close = () => {
      sidebar.classList.remove("is-open");
      sidebar.setAttribute("aria-hidden", "true");
      openButton.setAttribute("aria-expanded", "false");
      backdrop.hidden = true;
      document.body.classList.remove("sidebar-visible");
    };

    openButton.addEventListener("click", open);
    closeButton.addEventListener("click", close);
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
    });

    sidebar.querySelectorAll("[data-target-tab]").forEach(button => {
      button.addEventListener("click", () => {
        const target = document.getElementById(button.dataset.targetTab);
        if (target) {
          target.click();
          sidebar.querySelectorAll("[data-target-tab]").forEach(item => {
            item.classList.toggle("is-current", item === button);
          });
        } else {
          console.error("NOVIA sidebar: tab tujuan tidak ditemukan:", button.dataset.targetTab);
        }
        close();
      });
    });

    const themeButton = document.getElementById("sidebarTheme");
    if (themeButton) {
      themeButton.addEventListener("click", () => {
        const existing = document.querySelector(".theme-toggle");
        if (existing) existing.click();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSidebar, { once: true });
  } else {
    initSidebar();
  }
})();
