/* Shared behavior for the planner, study library, and grade calculator. */
const STORAGE_KEYS = {
  theme: "devpath-theme",
  tasks: "devpath-tasks",
  bookmarks: "devpath-bookmarks",
  courses: "devpath-courses"
};

function readStorage(key, fallback) {
  try {
    const savedValue = localStorage.getItem(key);
    return savedValue === null ? fallback : JSON.parse(savedValue);
  } catch (error) {
    console.error(`Could not read "${key}" from local storage.`, error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save "${key}" to local storage.`, error);
    return false;
  }
}

function makeId() {
  return window.crypto && typeof window.crypto.randomUUID === "function"
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function setFormMessage(element, message) {
  if (element) element.textContent = message;
}

function initializeSharedPageFeatures() {
  const savedTheme = readStorage(STORAGE_KEYS.theme, "light");
  document.documentElement.dataset.theme = savedTheme === "dark" ? "dark" : "light";

  document.querySelectorAll(".theme-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = nextTheme;
      button.setAttribute("aria-label", `Switch to ${nextTheme === "dark" ? "light" : "dark"} mode`);
      writeStorage(STORAGE_KEYS.theme, nextTheme);
    });
  });
  document.querySelectorAll(".theme-toggle").forEach((button) => {
    const theme = document.documentElement.dataset.theme;
    button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
  });

  document.querySelectorAll(".current-year").forEach((element) => {
    element.textContent = String(new Date().getFullYear());
  });

  const dateElement = document.querySelector("#current-date");
  if (dateElement) {
    dateElement.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric"
    }).format(new Date()).toUpperCase();
  }

  const menuButton = document.querySelector(".menu-toggle");
  const mobileNav = document.querySelector(".mobile-nav");
  if (menuButton && mobileNav) {
    menuButton.addEventListener("click", () => {
      const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!isExpanded));
      menuButton.setAttribute("aria-label", isExpanded ? "Open navigation" : "Close navigation");
      mobileNav.classList.toggle("is-open", !isExpanded);
    });
  }
}

function initializeTaskPlanner() {
  const form = document.querySelector("#task-form");
  const taskList = document.querySelector("#task-list");
  if (!form || !taskList) return;

  const titleInput = document.querySelector("#task-title");
  const topicInput = document.querySelector("#task-topic");
  const dateInput = document.querySelector("#task-date");
  const priorityInput = document.querySelector("#task-priority");
  const submitButton = document.querySelector("#task-submit");
  const formHeading = document.querySelector("#task-form-heading");
  const message = document.querySelector("#task-form-message");
  const cancelEditButton = document.querySelector("#cancel-task-edit");
  const searchInput = document.querySelector("#task-search");
  let tasks = readStorage(STORAGE_KEYS.tasks, []);
  if (!Array.isArray(tasks)) {
    console.error("Saved study sessions were not a list. Starting with an empty planner.");
    tasks = [];
  }
  let selectedFilter = "all";
  let editingId = null;

  const persist = () => {
    if (writeStorage(STORAGE_KEYS.tasks, tasks)) render();
    else setFormMessage(message, "This browser could not save your changes. Check its storage settings.");
  };

  function resetForm() {
    form.reset();
    editingId = null;
    formHeading.textContent = "Add a study session";
    submitButton.querySelector("span").textContent = "Add session";
    cancelEditButton.classList.add("hidden");
    setFormMessage(message, "");
  }

  function render() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const visibleTasks = tasks.filter((task) => {
      const matchesStatus = selectedFilter === "all"
        || (selectedFilter === "active" && !task.completed)
        || (selectedFilter === "completed" && task.completed);
      const matchesSearch = `${task.title} ${task.topic}`.toLowerCase().includes(searchTerm);
      return matchesStatus && matchesSearch;
    });
    taskList.replaceChildren();

    if (visibleTasks.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const icon = document.createElement("span");
      icon.className = "empty-icon";
      icon.textContent = searchTerm ? "⌕" : "＋";
      const heading = document.createElement("h3");
      heading.textContent = searchTerm ? "No matching sessions" : "Your plan starts here";
      const description = document.createElement("p");
      description.textContent = searchTerm
        ? "Try a different search or filter."
        : "Add a study session above and make today count.";
      empty.append(icon, heading, description);
      taskList.append(empty);
    }

    visibleTasks.forEach((task) => {
      const row = document.createElement("article");
      row.className = `task-row${task.completed ? " is-complete" : ""}`;
      const checkButton = document.createElement("button");
      checkButton.className = "task-check";
      checkButton.type = "button";
      checkButton.dataset.action = "toggle";
      checkButton.dataset.taskId = task.id;
      checkButton.setAttribute("aria-label", task.completed ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`);
      checkButton.setAttribute("aria-pressed", String(Boolean(task.completed)));
      checkButton.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.5"></path></svg>';

      const main = document.createElement("div");
      main.className = "task-main";
      const title = document.createElement("p");
      title.className = "task-title";
      title.textContent = task.title;
      const meta = document.createElement("div");
      meta.className = "task-meta";
      const topic = document.createElement("span");
      topic.className = "task-tag";
      topic.textContent = task.topic;
      meta.append(topic);
      if (task.dueDate) {
        const dueDate = document.createElement("span");
        dueDate.textContent = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
          .format(new Date(`${task.dueDate}T12:00:00`));
        meta.append(dueDate);
      }
      const priority = document.createElement("span");
      priority.className = `priority-${String(task.priority || "Normal").toLowerCase()}`;
      const priorityDot = document.createElement("span");
      priorityDot.className = "priority-dot";
      priority.append(priorityDot, document.createTextNode(task.priority || "Normal"));
      meta.append(priority);
      main.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "task-actions";
      actions.append(
        createActionButton("edit", task.id, "Edit session", '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13.5 4.5 2 2M4 16l3.7-.7L16 7a1.4 1.4 0 0 0-2-2l-8.3 8.3L5 17Z"></path></svg>'),
        createActionButton("delete", task.id, "Delete session", '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12m-9 0V4h6v2m-7 0 1 11h6l1-11m-5 3v5m3-5v5"></path></svg>')
      );
      row.append(checkButton, main, actions);
      taskList.append(row);
    });

    const completedCount = tasks.filter((task) => task.completed).length;
    const percentage = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
    document.querySelector("#task-total").textContent = String(tasks.length);
    document.querySelector("#task-completed").textContent = String(completedCount);
    document.querySelector("#task-count-label").textContent = `${tasks.length} ${tasks.length === 1 ? "session" : "sessions"}`;
    document.querySelector("#progress-percent").textContent = `${percentage}%`;
    document.querySelector("#progress-bar").setAttribute("aria-valuenow", String(percentage));
    document.querySelector("#progress-fill").style.width = `${percentage}%`;
    document.querySelector("#progress-footnote").textContent = tasks.length
      ? `${completedCount} of ${tasks.length} sessions complete.`
      : "Add a session to get started.";
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    if (!title) {
      setFormMessage(message, "Add a title for your study session.");
      titleInput.focus();
      return;
    }
    const session = {
      title,
      topic: topicInput.value,
      dueDate: dateInput.value,
      priority: priorityInput.value,
      completed: false
    };
    if (editingId) {
      const currentTask = tasks.find((task) => task.id === editingId);
      if (currentTask) Object.assign(currentTask, session, { completed: currentTask.completed });
    } else {
      tasks.unshift({ id: makeId(), ...session });
    }
    const wasEditing = Boolean(editingId);
    if (!writeStorage(STORAGE_KEYS.tasks, tasks)) {
      setFormMessage(message, "This browser could not save your changes. Check its storage settings.");
      return;
    }
    resetForm();
    render();
    if (!wasEditing) setFormMessage(message, "Session added and saved on this device.");
  });

  cancelEditButton.addEventListener("click", resetForm);
  searchInput.addEventListener("input", render);

  document.querySelectorAll("[data-task-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedFilter = button.dataset.taskFilter;
      document.querySelectorAll("[data-task-filter]").forEach((filterButton) => {
        const isSelected = filterButton === button;
        filterButton.classList.toggle("active", isSelected);
        filterButton.setAttribute("aria-pressed", String(isSelected));
      });
      render();
    });
  });

  taskList.addEventListener("click", (event) => {
    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;
    const task = tasks.find((item) => item.id === actionButton.dataset.taskId);
    if (!task) return;

    if (actionButton.dataset.action === "toggle") {
      task.completed = !task.completed;
      persist();
    } else if (actionButton.dataset.action === "delete") {
      tasks = tasks.filter((item) => item.id !== task.id);
      if (editingId === task.id) resetForm();
      persist();
    } else if (actionButton.dataset.action === "edit") {
      editingId = task.id;
      titleInput.value = task.title;
      topicInput.value = task.topic;
      dateInput.value = task.dueDate || "";
      priorityInput.value = task.priority || "Normal";
      formHeading.textContent = "Edit study session";
      submitButton.querySelector("span").textContent = "Save changes";
      cancelEditButton.classList.remove("hidden");
      setFormMessage(message, "");
      titleInput.focus();
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  render();
}

function initializeStudyLibrary() {
  const grid = document.querySelector("#resource-grid");
  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll("[data-resource-card]"));
  const searchInput = document.querySelector("#resource-search");
  const resultsLabel = document.querySelector("#resource-results");
  const bookmarkMessage = document.querySelector("#bookmark-message");
  const emptyState = document.querySelector("#resource-empty");
  let selectedCategory = "all";
  let bookmarks = readStorage(STORAGE_KEYS.bookmarks, []);
  if (!Array.isArray(bookmarks)) {
    console.error("Saved library bookmarks were not a list. Starting with no bookmarks.");
    bookmarks = [];
  }

  function render() {
    const term = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;
    cards.forEach((card) => {
      const matchesCategory = selectedCategory === "all" || card.dataset.category === selectedCategory;
      const searchableText = `${card.dataset.search} ${card.textContent}`.toLowerCase();
      const matchesSearch = searchableText.includes(term);
      const isVisible = matchesCategory && matchesSearch;
      card.classList.toggle("is-filtered", !isVisible);
      if (isVisible) visibleCount += 1;
    });
    emptyState.classList.toggle("hidden", visibleCount > 0);
    resultsLabel.textContent = `Showing ${visibleCount} ${visibleCount === 1 ? "topic" : "topics"}`;

    grid.querySelectorAll("[data-bookmark-id]").forEach((button) => {
      const isSaved = bookmarks.includes(button.dataset.bookmarkId);
      button.setAttribute("aria-pressed", String(isSaved));
      button.querySelector("span").textContent = isSaved ? "Saved" : "Save";
      button.setAttribute("aria-label", `${isSaved ? "Remove" : "Save"} ${button.dataset.bookmarkId} ${isSaved ? "bookmark" : "to bookmarks"}`);
    });
  }

  document.querySelectorAll("[data-resource-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedCategory = button.dataset.resourceFilter;
      document.querySelectorAll("[data-resource-filter]").forEach((filterButton) => {
        const isSelected = filterButton === button;
        filterButton.classList.toggle("active", isSelected);
        filterButton.setAttribute("aria-pressed", String(isSelected));
      });
      render();
    });
  });
  searchInput.addEventListener("input", render);
  grid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-bookmark-id]");
    if (!button) return;
    const id = button.dataset.bookmarkId;
    const updatedBookmarks = bookmarks.includes(id)
      ? bookmarks.filter((bookmark) => bookmark !== id)
      : [...bookmarks, id];
    if (!writeStorage(STORAGE_KEYS.bookmarks, updatedBookmarks)) {
      setFormMessage(bookmarkMessage, "Bookmark not saved. Check your browser's storage settings.");
      return;
    }
    bookmarks = updatedBookmarks;
    setFormMessage(bookmarkMessage, "");
    render();
  });
  render();
}

const GRADE_POINTS = {
  A: 4.0,
  "A-": 3.7,
  "B+": 3.3,
  B: 3.0,
  "B-": 2.7,
  "C+": 2.3,
  C: 2.0,
  D: 1.0,
  F: 0.0
};

function initializeGradeCalculator() {
  const form = document.querySelector("#course-form");
  const courseList = document.querySelector("#course-list");
  if (!form || !courseList) return;

  const nameInput = document.querySelector("#course-name");
  const creditsInput = document.querySelector("#course-credits");
  const gradeInput = document.querySelector("#course-grade");
  const formHeading = document.querySelector("#course-form-heading");
  const submitButton = document.querySelector("#course-submit");
  const cancelEditButton = document.querySelector("#cancel-course-edit");
  const message = document.querySelector("#course-form-message");
  const emptyState = document.querySelector("#course-empty");
  let courses = readStorage(STORAGE_KEYS.courses, []);
  if (!Array.isArray(courses)) {
    console.error("Saved courses were not a list. Starting with an empty calculator.");
    courses = [];
  }
  let editingId = null;

  function resetForm() {
    form.reset();
    editingId = null;
    formHeading.textContent = "Add a course";
    submitButton.querySelector("span").textContent = "Add course";
    cancelEditButton.classList.add("hidden");
    setFormMessage(message, "");
  }

  function render() {
    courseList.replaceChildren();
    emptyState.classList.toggle("hidden", courses.length > 0);
    courses.forEach((course) => {
      const row = document.createElement("article");
      row.className = "course-row";
      const name = document.createElement("span");
      name.className = "course-name";
      name.textContent = course.name;

      const creditsCell = document.createElement("span");
      creditsCell.className = "course-cell credits-cell";
      const creditsLabel = document.createElement("strong");
      creditsLabel.textContent = "CREDITS";
      creditsCell.append(creditsLabel, document.createTextNode(String(course.credits)));

      const gradeCell = document.createElement("span");
      gradeCell.className = "course-cell";
      const gradeLabel = document.createElement("strong");
      gradeLabel.textContent = "GRADE";
      const gradePill = document.createElement("span");
      gradePill.className = "grade-pill";
      gradePill.textContent = course.grade;
      gradeCell.append(gradeLabel, gradePill);

      const pointsCell = document.createElement("span");
      pointsCell.className = "course-cell";
      const pointsLabel = document.createElement("strong");
      pointsLabel.textContent = "POINTS";
      pointsCell.append(pointsLabel, document.createTextNode(GRADE_POINTS[course.grade].toFixed(1)));

      const actions = document.createElement("div");
      actions.className = "task-actions";
      actions.append(
        createActionButton("edit-course", course.id, `Edit ${course.name}`, '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13.5 4.5 2 2M4 16l3.7-.7L16 7a1.4 1.4 0 0 0-2-2l-8.3 8.3L5 17Z"></path></svg>'),
        createActionButton("delete-course", course.id, `Delete ${course.name}`, '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12m-9 0V4h6v2m-7 0 1 11h6l1-11m-5 3v5m3-5v5"></path></svg>')
      );
      row.append(name, creditsCell, gradeCell, pointsCell, actions);
      courseList.append(row);
    });

    const totalCredits = courses.reduce((sum, course) => sum + course.credits, 0);
    const totalPoints = courses.reduce((sum, course) => sum + GRADE_POINTS[course.grade] * course.credits, 0);
    const gpa = totalCredits ? totalPoints / totalCredits : 0;
    document.querySelector("#gpa-score").textContent = gpa.toFixed(2);
    document.querySelector("#total-credits").textContent = String(totalCredits);
    document.querySelector("#course-count").textContent = `${courses.length} ${courses.length === 1 ? "COURSE" : "COURSES"}`;
    document.querySelector("#gpa-summary").textContent = courses.length
      ? `Based on ${courses.length} ${courses.length === 1 ? "course" : "courses"} in your list.`
      : "Add courses to calculate your estimate.";
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const credits = Number(creditsInput.value);
    if (!name || !Number.isFinite(credits) || credits < 0.5 || credits > 30) {
      setFormMessage(message, "Enter a course name and credits between 0.5 and 30.");
      if (!name) nameInput.focus();
      else creditsInput.focus();
      return;
    }
    const course = { name, credits, grade: gradeInput.value };
    if (editingId) {
      const existingCourse = courses.find((item) => item.id === editingId);
      if (existingCourse) Object.assign(existingCourse, course);
    } else {
      courses.push({ id: makeId(), ...course });
    }
    if (!writeStorage(STORAGE_KEYS.courses, courses)) {
      setFormMessage(message, "This browser could not save your changes. Check its storage settings.");
      return;
    }
    resetForm();
    render();
  });

  cancelEditButton.addEventListener("click", resetForm);
  courseList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const course = courses.find((item) => item.id === button.dataset.taskId);
    if (!course) return;

    if (button.dataset.action === "delete-course") {
      courses = courses.filter((item) => item.id !== course.id);
      if (editingId === course.id) resetForm();
      if (!writeStorage(STORAGE_KEYS.courses, courses)) {
        setFormMessage(message, "This browser could not save your changes. Check its storage settings.");
        return;
      }
      render();
    } else if (button.dataset.action === "edit-course") {
      editingId = course.id;
      nameInput.value = course.name;
      creditsInput.value = String(course.credits);
      gradeInput.value = course.grade;
      formHeading.textContent = "Edit course";
      submitButton.querySelector("span").textContent = "Save changes";
      cancelEditButton.classList.remove("hidden");
      setFormMessage(message, "");
      nameInput.focus();
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
  render();
}

function createActionButton(action, id, label, icon) {
  const button = document.createElement("button");
  button.className = "task-action";
  button.type = "button";
  button.dataset.action = action;
  button.dataset.taskId = id;
  button.setAttribute("aria-label", label);
  button.innerHTML = icon;
  return button;
}

initializeSharedPageFeatures();
initializeTaskPlanner();
initializeStudyLibrary();
initializeGradeCalculator();
