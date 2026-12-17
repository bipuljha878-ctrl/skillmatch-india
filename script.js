document.addEventListener("DOMContentLoaded", () => {
  const AUTH_STORAGE_KEY = "skillmatch_user";

  const state = {
    degree: "B.Tech",
    experience: "Fresher",
    selectedSkills: new Set(),
    rolesCache: null,
    lastMatches: null,
  };

  const degreeSelect = document.getElementById("degree-select");
  const experienceSelect = document.getElementById("experience-select");
  const skillsBarSummary = document.getElementById("skills-bar-summary");
  const skillsSummaryTrigger = document.getElementById("skills-summary-trigger");
  const skillsContainer = document.getElementById("skills-container");
  const skillChips = document.querySelectorAll(".skill-chip");
  const selectedCountEl = document.getElementById("selected-count");
  const clearSkillsBtn = document.getElementById("clear-skills-btn");
  const finderForm = document.getElementById("skill-finder-form");
  const feedbackEl = document.getElementById("finder-feedback");

  const resultsSection = document.getElementById("results-section");
  const resultsSubtitle = document.getElementById("results-subtitle");
  const resultsAuthHint = document.getElementById("results-auth-hint");
  const resultsContainer = document.getElementById("results-container");
  const resetFiltersBtn = document.getElementById("reset-filters-btn");
  const skillFinderSection = document.getElementById("skill-finder");

  const signInBtn = document.getElementById("sign-in-btn");
  const userBadge = document.getElementById("user-badge");
  const userNameLabel = document.getElementById("user-name-label");
  const signOutBtn = document.getElementById("sign-out-btn");

  const loginModal = document.getElementById("login-modal");
  const closeModalBtn = document.getElementById("close-modal-btn");
  const googleSignInBtn = document.getElementById("google-signin-btn");
  const currentYearEl = document.getElementById("current-year");

  const CHIP_BASE_CLASSES = [
    "inline-flex",
    "items-center",
    "gap-2.5",
    "rounded-xl",
    "border",
    "px-3.5",
    "py-2.5",
    "text-sm",
    "font-semibold",
    "transition-all",
    "cursor-pointer",
    "select-none",
    "focus:outline-none",
    "focus-visible:ring-2",
    "focus-visible:ring-brand-blue/40",
  ];

  const CHIP_UNSELECTED_CLASSES = [
    "border-slate-200/90",
    "bg-white",
    "text-brand-ink",
    "shadow-sm",
    "hover:border-blue-300",
    "hover:shadow-md",
    "hover:-translate-y-0.5",
  ];

  const CHIP_SELECTED_CLASSES = [
    "border-indigo-500",
    "bg-indigo-50/90",
    "text-indigo-700",
    "shadow-sm",
    "ring-1",
    "ring-indigo-500/30",
  ];

  const ICON_BASE_CLASSES = [
    "flex",
    "h-7",
    "w-7",
    "items-center",
    "justify-center",
    "rounded-full",
    "text-[11px]",
    "font-extrabold",
    "shrink-0",
  ];

  if (currentYearEl) {
    currentYearEl.textContent = new Date().getFullYear();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function isLoggedIn() {
    return Boolean(getCurrentUser());
  }

  function updateAuthUI() {
    const user = getCurrentUser();
    if (user) {
      signInBtn.classList.add("hidden");
      userBadge.classList.remove("hidden");
      userBadge.classList.add("flex");
      userNameLabel.textContent = user.name || "Signed in";
    } else {
      signInBtn.classList.remove("hidden");
      userBadge.classList.add("hidden");
      userBadge.classList.remove("flex");
    }
  }

  function openLoginModal() {
    loginModal.classList.remove("hidden");
    loginModal.classList.add("flex");
    document.body.classList.add("overflow-hidden");
    googleSignInBtn.focus();
  }

  function closeLoginModal() {
    loginModal.classList.add("hidden");
    loginModal.classList.remove("flex");
    document.body.classList.remove("overflow-hidden");
  }

  function applyChipStyle(chip, isSelected) {
    chip.setAttribute("aria-pressed", String(isSelected));
    chip.classList.remove(...CHIP_UNSELECTED_CLASSES, ...CHIP_SELECTED_CLASSES);
    chip.classList.add(
      ...CHIP_BASE_CLASSES,
      ...(isSelected ? CHIP_SELECTED_CLASSES : CHIP_UNSELECTED_CLASSES)
    );

    const iconEl = chip.querySelector(".chip-icon");
    if (iconEl) {
      iconEl.classList.add(...ICON_BASE_CLASSES);
    }
  }

  function updateSelectedUI() {
    const selected = Array.from(state.selectedSkills);
    const count = selected.length;

    selectedCountEl.textContent = `${count} selected`;
    clearSkillsBtn.classList.toggle("hidden", count === 0);

    if (count === 0) {
      skillsBarSummary.textContent = "Pick skills below";
      skillsBarSummary.classList.remove("text-brand-ink");
      skillsBarSummary.classList.add("text-brand-muted");
    } else {
      const preview =
        count <= 2
          ? selected.join(", ")
          : `${selected.slice(0, 2).join(", ")} +${count - 2}`;
      skillsBarSummary.textContent = preview;
      skillsBarSummary.classList.remove("text-brand-muted");
      skillsBarSummary.classList.add("text-brand-ink");
    }
  }

  function showFeedback(message, variant = "info") {
    const variants = {
      info: "border-blue-200 bg-blue-50/90 text-brand-ink",
      warning: "border-amber-200 bg-amber-50 text-amber-900",
      error: "border-red-200 bg-red-50 text-red-900",
    };

    feedbackEl.className = `mx-auto mt-6 max-w-2xl rounded-xl border px-4 py-3 text-sm font-medium ${variants[variant] || variants.info}`;
    feedbackEl.textContent = message;
    feedbackEl.classList.remove("hidden");
  }

  function hideFeedback() {
    feedbackEl.classList.add("hidden");
  }

  async function loadRoles() {
    if (Array.isArray(state.rolesCache)) {
      return state.rolesCache;
    }

    const response = await fetch("data.json");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const roles = Array.isArray(data) ? data : data.roles;
    if (!Array.isArray(roles)) {
      throw new Error("Invalid data.json format");
    }

    state.rolesCache = roles;
    return roles;
  }

  function computeMatches(roles, degree, experience, selectedSkills) {
    const normalizedSelected = new Set(
      Array.from(selectedSkills).map((s) => s.trim().toLowerCase())
    );

    return roles
      .filter((item) => {
        const degreeOk =
          degree === "Any" ||
          (Array.isArray(item.eligibleDegrees) &&
            item.eligibleDegrees.includes(degree));
        const expOk = item.experience === experience;
        return degreeOk && expOk;
      })
      .map((item) => {
        const required = Array.isArray(item.requiredSkills)
          ? item.requiredSkills
          : [];
        const matchedSkills = required.filter((skill) =>
          normalizedSelected.has(skill.trim().toLowerCase())
        );
        const missingSkills = required.filter(
          (skill) => !normalizedSelected.has(skill.trim().toLowerCase())
        );
        const matchPercent =
          required.length > 0
            ? Math.round((matchedSkills.length / required.length) * 100)
            : 0;

        return {
          ...item,
          matchedSkills,
          missingSkills,
          matchPercent,
        };
      })
      .sort((a, b) => {
        if (b.matchPercent !== a.matchPercent) {
          return b.matchPercent - a.matchPercent;
        }
        if (b.matchedSkills.length !== a.matchedSkills.length) {
          return b.matchedSkills.length - a.matchedSkills.length;
        }
        return (a.id || 0) - (b.id || 0);
      });
  }

  function getTypeBadgeClasses(type) {
    const map = {
      Product: "bg-indigo-50 text-indigo-700 ring-indigo-200",
      Service: "bg-slate-100 text-slate-700 ring-slate-200",
      Startup: "bg-orange-50 text-brand-coral ring-orange-200",
    };
    return map[type] || "bg-blue-50 text-brand-blue ring-blue-200";
  }

  function getMatchBarColor(percent) {
    if (percent >= 75) return "bg-emerald-500";
    if (percent >= 45) return "bg-brand-blue";
    return "bg-amber-500";
  }

  function getMatchTextColor(percent) {
    if (percent >= 75) return "text-emerald-700";
    if (percent >= 45) return "text-brand-blue";
    return "text-amber-700";
  }

  function createCompanyCardHtml(item, isLockedCard = false) {
    const initial = escapeHtml((item.company || "?").charAt(0).toUpperCase());
    const typeClasses = getTypeBadgeClasses(item.type);
    const barColor = getMatchBarColor(item.matchPercent);
    const percentTextColor = getMatchTextColor(item.matchPercent);

    const matchedBadges =
      item.matchedSkills.length > 0
        ? item.matchedSkills
            .map(
              (skill) =>
                `<span class="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">${escapeHtml(skill)}</span>`
            )
            .join("")
        : `<span class="text-xs font-medium text-slate-400">None yet</span>`;

    const missingBadges =
      item.missingSkills.length > 0
        ? item.missingSkills
            .map(
              (skill) =>
                `<span class="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">${escapeHtml(skill)}</span>`
            )
            .join("")
        : `<span class="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">All required skills matched</span>`;

    const applyButton = isLockedCard
      ? `<span class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-white">Direct Apply</span>`
      : `<a href="${escapeHtml(item.careerUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition-all hover:bg-brand-blueDark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue">
          <span>Direct Apply</span>
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </a>`;

    return `
      <article class="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all hover:border-blue-200 hover:shadow-md">
        <div>
          <!-- Card Header -->
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-center gap-3">
              <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-base font-extrabold text-brand-blue ring-1 ring-blue-100">
                ${initial}
              </div>
              <div class="min-w-0">
                <h3 class="truncate text-base font-extrabold text-brand-ink leading-snug">
                  ${escapeHtml(item.company)}
                </h3>
                <p class="text-sm font-semibold text-brand-muted leading-snug">
                  ${escapeHtml(item.role)}
                </p>
              </div>
            </div>
            <span class="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${typeClasses}">
              ${escapeHtml(item.type)}
            </span>
          </div>

          <!-- Match % Progress Bar -->
          <div class="mt-4 rounded-xl bg-slate-50/80 p-3 ring-1 ring-slate-100">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-brand-muted">Skill Match Score</span>
              <span class="${percentTextColor}">${item.matchPercent}% Match</span>
            </div>
            <div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div class="h-full rounded-full transition-all duration-300 ${barColor}" style="width: ${item.matchPercent}%"></div>
            </div>
          </div>

          <!-- Skills Breakdown -->
          <div class="mt-4 space-y-2.5">
            <div>
              <span class="block text-[11px] font-bold uppercase tracking-wider text-brand-subtle">
                Matched Skills
              </span>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                ${matchedBadges}
              </div>
            </div>
            <div>
              <span class="block text-[11px] font-bold uppercase tracking-wider text-brand-subtle">
                Missing Skills
              </span>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                ${missingBadges}
              </div>
            </div>
          </div>
        </div>

        <!-- Card Footer -->
        <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div>
            <span class="block text-[11px] font-semibold uppercase tracking-wider text-brand-subtle">
              Salary Range
            </span>
            <span class="text-sm font-extrabold text-brand-ink">
              ${escapeHtml(item.salaryRange)}
            </span>
          </div>
          ${applyButton}
        </div>
      </article>
    `;
  }

  function renderResults(matches) {
    state.lastMatches = matches;
    resultsSection.classList.remove("hidden");

    const count = matches.length;
    const hasNoExactMatch = count === 0 || matches[0].matchPercent === 0;

    if (hasNoExactMatch) {
      resultsSubtitle.textContent = `Showing results for ${state.degree} • ${state.experience}`;
      resultsAuthHint.classList.add("hidden");
      resultsContainer.innerHTML = `
        <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <span class="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-200">
            <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
          </span>
          <p class="mt-3 text-base font-extrabold text-brand-ink">
            No exact match found — try adding more skills
          </p>
          <p class="mt-1.5 text-sm text-brand-muted">
            Select additional skills above or adjust your Degree / Experience filters to see matching companies.
          </p>
        </div>
      `;
      return;
    }

    resultsSubtitle.textContent = `${count} ${count === 1 ? "company matches" : "companies match"} ${state.degree} • ${state.experience}, sorted by highest skill match.`;

    const loggedIn = isLoggedIn();
    const shouldLockRemaining = !loggedIn && count > 2;

    resultsAuthHint.classList.toggle("hidden", !shouldLockRemaining);

    if (!shouldLockRemaining) {
      resultsContainer.innerHTML = `
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          ${matches.map((item) => createCompanyCardHtml(item, false)).join("")}
        </div>
      `;
      return;
    }

    const unlockedCards = matches.slice(0, 2);
    const lockedCards = matches.slice(2);

    resultsContainer.innerHTML = `
      <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
        ${unlockedCards.map((item) => createCompanyCardHtml(item, false)).join("")}
      </div>

      <div class="relative mt-5 min-h-[260px] overflow-hidden rounded-2xl">
        <div aria-hidden="true" class="grid grid-cols-1 gap-5 blur-sm pointer-events-none select-none opacity-75 md:grid-cols-2">
          ${lockedCards.map((item) => createCompanyCardHtml(item, true)).join("")}
        </div>

        <div class="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-b from-white/40 via-white/75 to-white/95 p-6 text-center">
          <div class="max-w-md rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-xl backdrop-blur-md">
            <span class="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-brand-blue ring-1 ring-blue-200">
              <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </span>
            <h3 class="mt-3 text-base font-extrabold text-brand-ink">
              +${lockedCards.length} more matching ${lockedCards.length === 1 ? "company" : "companies"} hidden
            </h3>
            <p class="mt-1 text-xs font-medium text-brand-muted sm:text-sm">
              Sign in for free to view every match score, missing skills, and career apply link.
            </p>
            <button
              id="unlock-matches-btn"
              type="button"
              class="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-blue px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-brand-blueDark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              Sign in to unlock all matches &amp; direct apply links
            </button>
          </div>
        </div>
      </div>
    `;

    const unlockBtn = document.getElementById("unlock-matches-btn");
    if (unlockBtn) {
      unlockBtn.addEventListener("click", openLoginModal);
    }
  }

  // Initialize skill chips
  skillChips.forEach((chip) => {
    applyChipStyle(chip, false);

    chip.addEventListener("click", () => {
      const skill = chip.dataset.skill;
      const isNowSelected = !state.selectedSkills.has(skill);

      if (isNowSelected) {
        state.selectedSkills.add(skill);
      } else {
        state.selectedSkills.delete(skill);
      }

      applyChipStyle(chip, isNowSelected);
      updateSelectedUI();
      hideFeedback();
    });
  });

  // Degree & Experience selection
  degreeSelect.addEventListener("change", (event) => {
    state.degree = event.target.value;
    hideFeedback();
  });

  experienceSelect.addEventListener("change", (event) => {
    state.experience = event.target.value;
    hideFeedback();
  });

  // Focus/scroll to chips when clicking summary slot in pill bar
  if (skillsSummaryTrigger && skillsContainer) {
    skillsSummaryTrigger.addEventListener("click", () => {
      skillsContainer.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  // Clear all selected skills
  clearSkillsBtn.addEventListener("click", () => {
    state.selectedSkills.clear();
    skillChips.forEach((chip) => applyChipStyle(chip, false));
    updateSelectedUI();
    hideFeedback();
  });

  // Reset all filters & hide results
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
      state.degree = "B.Tech";
      state.experience = "Fresher";
      degreeSelect.value = "B.Tech";
      experienceSelect.value = "Fresher";
      state.selectedSkills.clear();
      state.lastMatches = null;

      skillChips.forEach((chip) => applyChipStyle(chip, false));
      updateSelectedUI();
      hideFeedback();
      resultsSection.classList.add("hidden");
      resultsContainer.innerHTML = "";

      if (skillFinderSection) {
        skillFinderSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  // Handle "Find Matching Companies" click
  finderForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (state.selectedSkills.size === 0) {
      showFeedback(
        "Please tap at least 1 skill below (e.g., HTML, Java, Python, or SQL) to find matching roles.",
        "warning"
      );
      return;
    }

    hideFeedback();

    try {
      const roles = await loadRoles();
      const matches = computeMatches(
        roles,
        state.degree,
        state.experience,
        state.selectedSkills
      );
      renderResults(matches);
      resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (_) {
      showFeedback(
        "Could not load company roles right now. Please make sure the app is running on a local server.",
        "error"
      );
    }
  });

  // Navbar Sign In / Sign Out & Login Modal events
  signInBtn.addEventListener("click", openLoginModal);

  signOutBtn.addEventListener("click", () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    updateAuthUI();
    if (state.lastMatches) {
      renderResults(state.lastMatches);
    }
  });

  closeModalBtn.addEventListener("click", closeLoginModal);

  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      closeLoginModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !loginModal.classList.contains("hidden")) {
      closeLoginModal();
    }
  });

  googleSignInBtn.addEventListener("click", () => {
    const mockUser = {
      name: "Graduate User",
      email: "graduate@gmail.com",
      provider: "google",
      signedInAt: new Date().toISOString(),
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(mockUser));
    updateAuthUI();
    closeLoginModal();

    if (state.lastMatches) {
      renderResults(state.lastMatches);
    }
  });

  // Initialize auth UI on load
  updateAuthUI();
});
