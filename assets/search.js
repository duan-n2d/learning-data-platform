(function () {
  const root = window.__ROOT_PREFIX__ || "";
  const language = window.__LANGUAGE__ || "en";
  const savedTheme = localStorage.getItem("theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);

  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    });
  }

  const input = document.getElementById("searchInput");
  const results = document.getElementById("searchResults");
  if (!input || !results) return;

  let index = [];
  let searchActive = false;

  function normalize(s) { return (s || "").toLowerCase(); }

  function renderResults() {
    const q = normalize(input.value.trim());
    results.replaceChildren();
    if (!searchActive || q.length < 2) {
      results.style.display = "none";
      return;
    }
    const words = q.split(/\s+/).filter(Boolean);
    const matches = index
      .map((item) => {
        const hay = normalize(item.title + " " + item.description + " " + item.text);
        const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
        return { item, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    for (const { item } of matches) {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = root + item.url;
      const title = document.createElement("strong");
      title.textContent = item.title;
      const detail = document.createElement("small");
      detail.textContent = item.description || item.section || "Lesson";
      link.append(title, detail);
      results.append(link);
    }
    results.style.display = matches.length ? "block" : "none";
  }

  input.addEventListener("input", () => {
    searchActive = true;
    renderResults();
  });

  document.addEventListener("click", (e) => {
    if (!results.contains(e.target) && e.target !== input) {
      searchActive = false;
      results.style.display = "none";
    }
  });

  fetch(root + "search-index.json")
    .then((r) => {
      if (!r.ok) throw new Error("Search index request failed");
      return r.json();
    })
    .then((data) => {
      index = data.filter((item) => item.language === language);
      // The learner may have typed while the index was still loading.
      renderResults();
    })
    .catch(() => {});
})();
