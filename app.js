const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const icon = (name, className = "") => `<svg class="${className}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#039;"
}[character]));
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const desktop = $("#desktop");
const windowsLayer = $("#windows-layer");
const dock = $("#dock");
const activeAppButton = $("#active-app-button");
const dropdownMenu = $("#dropdown-menu");
const controlCenter = $("#control-center");
const launchpad = $("#launchpad");
const spotlight = $("#spotlight");
const spotlightInput = $("#spotlight-input");
const spotlightResults = $("#spotlight-results");
const launchpadSearchInput = $("#launchpad-search-input");
const launchpadGrid = $("#launchpad-grid");
const toast = $("#toast");

const defaultNotes = [
  {
    id: "welcome",
    title: "Добро пожаловать в XZ OS",
    body: "Это заметки внутри веб-симулятора macOS.\n\nПопробуйте перетаскивать окна, открывать Launchpad и искать приложения через Spotlight."
  },
  {
    id: "ideas",
    title: "Идеи",
    body: "• Собрать собственную обойную подборку\n• Добавить Terminal команду neofetch\n• Сделать ещё один рабочий стол"
  }
];

const fileSystem = {
  "Macintosh HD": [
    { name: "Projects", type: "folder", target: "Projects" },
    { name: "Documents", type: "folder", target: "Documents" },
    { name: "readme.txt", type: "file", content: "Добро пожаловать в XZ OS!" },
    { name: "wallpaper.png", type: "file", content: "Обои рабочего стола" }
  ],
  Projects: [
    { name: "xz-os", type: "folder", target: "xz-os" },
    { name: "ideas.txt", type: "file", content: "Новые идеи для симулятора" }
  ],
  Documents: [
    { name: "notes.txt", type: "file", content: "Текстовый документ" },
    { name: "todo.txt", type: "file", content: "Не забыть проверить проект" }
  ],
  "xz-os": [
    { name: "index.html", type: "file", content: "HTML-каркас приложения" },
    { name: "styles.css", type: "file", content: "Стили интерфейса" },
    { name: "app.js", type: "file", content: "Логика симулятора" }
  ]
};

const apps = {
  finder: {
    title: "Finder",
    icon: "finder",
    width: 780,
    height: 500,
    render: renderFinder
  },
  notes: {
    title: "Заметки",
    icon: "notes",
    width: 720,
    height: 480,
    render: renderNotes
  },
  terminal: {
    title: "Terminal",
    icon: "terminal",
    width: 650,
    height: 420,
    render: renderTerminal
  },
  settings: {
    title: "Настройки",
    icon: "settings",
    width: 720,
    height: 500,
    render: renderSettings
  }
};

const state = {
  windows: new Map(),
  zIndex: 100,
  activeApp: "finder",
  finderFolder: "Macintosh HD",
  selectedFile: null,
  settingsPage: "general",
  notes: loadNotes(),
  currentNoteId: "welcome",
  terminalOutput: "XZ OS Terminal\nВведите help, чтобы увидеть доступные команды.",
  menuItems: [],
  spotlightItems: [],
  spotlightIndex: 0,
  bootTimer: null,
  toastTimer: null
};

function loadNotes() {
  try {
    const saved = JSON.parse(localStorage.getItem("xz-notes"));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (error) {
    return defaultNotes;
  }
  return defaultNotes;
}

function saveNotes() {
  try {
    localStorage.setItem("xz-notes", JSON.stringify(state.notes));
  } catch (error) {
    showToast("Не удалось сохранить заметки локально");
  }
}

function showToast(message) {
  clearTimeout(state.toastTimer);
  toast.textContent = message;
  toast.classList.remove("hidden");
  state.toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

function updateClock() {
  const now = new Date();
  const time = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  $("#clock").textContent = time;
  $("#lock-time").textContent = time;
  $("#lock-date").textContent = now.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
}

function setTheme(theme, notify = false) {
  const dark = theme === "dark";
  document.body.classList.toggle("dark", dark);
  $("#theme-switch").classList.toggle("on", dark);
  try {
    localStorage.setItem("xz-theme", theme);
  } catch (error) {
    showToast("Тема применена только для этой сессии");
  }
  if (state.windows.has("settings")) rerenderApp("settings");
  if (notify) showToast(dark ? "Включена тёмная тема" : "Включена светлая тема");
}

function setWallpaper(name, notify = false) {
  document.body.dataset.wallpaper = name;
  $$(".wallpaper-option").forEach((option) => option.classList.toggle("active", option.dataset.wallpaper === name));
  try {
    localStorage.setItem("xz-wallpaper", name);
  } catch (error) {
    showToast("Обои применены только для этой сессии");
  }
  if (state.windows.has("settings")) rerenderApp("settings");
  if (notify) showToast("Обои рабочего стола изменены");
}

function renderDock() {
  const items = [
    { id: "finder", label: "Finder" },
    { id: "launchpad", label: "Launchpad" },
    { id: "notes", label: "Заметки" },
    { id: "terminal", label: "Terminal" },
    { id: "settings", label: "Настройки" }
  ];
  dock.innerHTML = items.map((item) => {
    if (item.id === "launchpad") {
      return `<button class="dock-item" data-action="launchpad" data-label="Launchpad">${icon("launchpad")}</button>`;
    }
    return `<button class="dock-item" data-app="${item.id}" data-label="${item.label}">${icon(apps[item.id].icon)}</button>`;
  }).join("") + `<span class="dock-separator"></span><button class="dock-item" data-action="trash" data-label="Корзина">${icon("trash")}</button>`;
  updateDock();
}

function updateDock() {
  $$(".dock-item[data-app]", dock).forEach((button) => {
    button.classList.toggle("running", state.windows.has(button.dataset.app));
  });
}

function openApp(appId, options = {}) {
  const app = apps[appId];
  if (!app) return;
  if (options.folder) state.finderFolder = options.folder;
  if (options.page) state.settingsPage = options.page;
  closeLaunchpad();
  closeSpotlight();
  closeDropdown();
  closeControlCenter();
  const existing = state.windows.get(appId);
  if (existing) {
    existing.el.classList.remove("minimized");
    existing.minimized = false;
    if (options.folder || options.page) rerenderApp(appId);
    focusWindow(appId);
    return;
  }
  const element = document.createElement("section");
  const width = Math.min(app.width, window.innerWidth - 32);
  const height = Math.min(app.height, window.innerHeight - 104);
  const offset = state.windows.size * 26;
  element.className = "window";
  element.dataset.app = appId;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
  element.style.left = `${clamp(54 + offset, 10, Math.max(10, window.innerWidth - width - 10))}px`;
  element.style.top = `${clamp(22 + offset, 10, Math.max(10, window.innerHeight - height - 100))}px`;
  element.innerHTML = `
    <div class="window-titlebar">
      <div class="traffic-lights">
        <button class="traffic-light close" data-window-action="close" aria-label="Закрыть"></button>
        <button class="traffic-light minimize" data-window-action="minimize" aria-label="Свернуть"></button>
        <button class="traffic-light maximize" data-window-action="maximize" aria-label="Развернуть"></button>
      </div>
      <span class="window-title">${escapeHtml(app.title)}</span>
    </div>
    <div class="window-content">${app.render()}</div>
    <div class="window-resize" aria-hidden="true"></div>
  `;
  windowsLayer.append(element);
  state.windows.set(appId, { el: element, app, minimized: false, maximized: false });
  bindWindow(element, appId);
  focusWindow(appId);
  if (appId === "terminal") $(".terminal-input", element)?.focus();
}

function bindWindow(element, appId) {
  element.addEventListener("pointerdown", () => focusWindow(appId));
  $(".window-titlebar", element).addEventListener("pointerdown", (event) => startDrag(event, element));
  $(".window-resize", element).addEventListener("pointerdown", (event) => startResize(event, element));
  $$("[data-window-action]", element).forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const action = button.dataset.windowAction;
      if (action === "close") closeWindow(appId);
      if (action === "minimize") minimizeWindow(appId);
      if (action === "maximize") toggleMaximize(appId);
    });
  });
}

function startDrag(event, element) {
  if (event.button !== 0 || event.target.closest("button") || element.classList.contains("maximized")) return;
  event.preventDefault();
  const handle = event.currentTarget;
  const startX = event.clientX;
  const startY = event.clientY;
  const layerRect = windowsLayer.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const originalLeft = rect.left - layerRect.left;
  const originalTop = rect.top - layerRect.top;
  handle.setPointerCapture(event.pointerId);
  const move = (moveEvent) => {
    element.style.left = `${clamp(originalLeft + moveEvent.clientX - startX, -rect.width + 90, layerRect.width - 90)}px`;
    element.style.top = `${clamp(originalTop + moveEvent.clientY - startY, 0, layerRect.height - 44)}px`;
  };
  const stop = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", stop);
    handle.removeEventListener("pointercancel", stop);
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
}

function startResize(event, element) {
  if (event.button !== 0 || element.classList.contains("maximized")) return;
  event.preventDefault();
  event.stopPropagation();
  const handle = event.currentTarget;
  const startX = event.clientX;
  const startY = event.clientY;
  const rect = element.getBoundingClientRect();
  handle.setPointerCapture(event.pointerId);
  const move = (moveEvent) => {
    element.style.width = `${clamp(rect.width + moveEvent.clientX - startX, 320, window.innerWidth - 20)}px`;
    element.style.height = `${clamp(rect.height + moveEvent.clientY - startY, 220, window.innerHeight - 100)}px`;
  };
  const stop = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", stop);
    handle.removeEventListener("pointercancel", stop);
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
}

function focusWindow(appId) {
  const windowState = state.windows.get(appId);
  if (!windowState) return;
  windowState.el.style.zIndex = ++state.zIndex;
  state.activeApp = appId;
  activeAppButton.textContent = windowState.app.title;
  updateDock();
}

function closeWindow(appId) {
  const windowState = state.windows.get(appId);
  if (!windowState) return;
  windowState.el.remove();
  state.windows.delete(appId);
  if (state.activeApp === appId) {
    const next = [...state.windows.keys()].at(-1) || "finder";
    state.activeApp = next;
    activeAppButton.textContent = apps[next]?.title || "Finder";
  }
  updateDock();
}

function minimizeWindow(appId) {
  const windowState = state.windows.get(appId);
  if (!windowState) return;
  windowState.el.classList.add("minimized");
  windowState.minimized = true;
  updateDock();
}

function toggleMaximize(appId) {
  const windowState = state.windows.get(appId);
  if (!windowState) return;
  windowState.maximized = !windowState.maximized;
  windowState.el.classList.toggle("maximized", windowState.maximized);
}

function rerenderApp(appId) {
  const windowState = state.windows.get(appId);
  if (!windowState) return;
  $(".window-content", windowState.el).innerHTML = windowState.app.render();
}

function sidebarButton(label, iconName, folder) {
  return `<button class="sidebar-button ${state.finderFolder === folder ? "active" : ""}" data-folder="${escapeHtml(folder)}">${icon(iconName)}<span>${escapeHtml(label)}</span></button>`;
}

function renderFinder() {
  const files = fileSystem[state.finderFolder] || [];
  return `
    <div class="finder-layout">
      <aside class="finder-sidebar">
        <h3>Избранное</h3>
        ${sidebarButton("Macintosh HD", "drive", "Macintosh HD")}
        ${sidebarButton("Projects", "folder", "Projects")}
        ${sidebarButton("Documents", "folder", "Documents")}
        <h3>Локации</h3>
        ${sidebarButton("XZ OS", "file", "xz-os")}
      </aside>
      <div class="finder-main">
        <div class="finder-toolbar">
          <span class="finder-path">${escapeHtml(state.finderFolder)}</span>
          <button class="new-folder-button" data-action="new-folder">+ Папка</button>
        </div>
        <div class="file-grid">
          ${files.length ? files.map((file, index) => `
            <button class="file-item ${state.selectedFile === index ? "selected" : ""}" data-file-index="${index}">
              ${icon(file.type === "folder" ? "folder" : "file")}
              <span>${escapeHtml(file.name)}</span>
            </button>
          `).join("") : `<p class="spotlight-empty">Папка пуста</p>`}
        </div>
      </div>
    </div>
  `;
}

function renderNotes() {
  if (!state.notes.some((note) => note.id === state.currentNoteId)) state.currentNoteId = state.notes[0]?.id;
  const currentNote = state.notes.find((note) => note.id === state.currentNoteId);
  return `
    <div class="notes-layout">
      <aside class="notes-sidebar">
        <h3>Заметки</h3>
        <div class="notes-list">
          ${state.notes.map((note) => `
            <button class="note-item ${note.id === state.currentNoteId ? "active" : ""}" data-note-id="${escapeHtml(note.id)}">
              <strong>${escapeHtml(note.title || "Без названия")}</strong>
              <small>${escapeHtml(note.body || "Нет текста")}</small>
            </button>
          `).join("")}
        </div>
        <button class="add-note-button" data-action="add-note">+ Новая заметка</button>
      </aside>
      <div class="note-editor-wrap">
        ${currentNote ? `
          <input class="note-editor-title" value="${escapeHtml(currentNote.title)}" aria-label="Название заметки">
          <textarea class="note-editor" aria-label="Текст заметки">${escapeHtml(currentNote.body)}</textarea>
        ` : `<p class="spotlight-empty">Создайте первую заметку</p>`}
      </div>
    </div>
  `;
}

function renderTerminal() {
  return `
    <div class="terminal-content">
      <div class="terminal-output">${escapeHtml(state.terminalOutput)}</div>
      <form class="terminal-form">
        <span class="terminal-prompt">xz@macbook ~ %</span>
        <input class="terminal-input" aria-label="Команда Terminal" autocomplete="off" spellcheck="false">
      </form>
    </div>
  `;
}

function settingsNavigation() {
  const pages = [
    ["general", "Общие", "settings"],
    ["appearance", "Оформление", "moon"],
    ["wallpaper", "Обои", "sun"],
    ["about", "Об этом Mac", "apple"]
  ];
  return pages.map(([id, label, iconName]) => `
    <button class="sidebar-button ${state.settingsPage === id ? "active" : ""}" data-settings-page="${id}">
      ${icon(iconName)}<span>${label}</span>
    </button>
  `).join("");
}

function settingsContent() {
  if (state.settingsPage === "appearance") {
    const dark = document.body.classList.contains("dark");
    return `
      <h2>Оформление</h2>
      <div class="setting-group">
        <h3>Тема</h3>
        <div class="theme-options">
          <button class="theme-option ${!dark ? "active" : ""}" data-theme="light"><div class="theme-preview light"></div>Светлая</button>
          <button class="theme-option ${dark ? "active" : ""}" data-theme="dark"><div class="theme-preview dark"></div>Тёмная</button>
        </div>
        <p>Тема применяется ко всем окнам и элементам интерфейса.</p>
      </div>
    `;
  }
  if (state.settingsPage === "wallpaper") {
    return `
      <h2>Обои</h2>
      <div class="setting-group">
        <h3>Рабочий стол</h3>
        <div class="wallpaper-options">
          ${["one", "two", "three", "four"].map((name) => `<button class="wallpaper-option wallpaper-${name} ${document.body.dataset.wallpaper === name ? "active" : ""}" data-wallpaper="${name}" aria-label="Обои ${name}"></button>`).join("")}
        </div>
        <p>Выберите настроение для своего рабочего стола.</p>
      </div>
    `;
  }
  if (state.settingsPage === "about") {
    return `
      <div class="about-hero">
        ${icon("apple")}
        <h2>XZ OS</h2>
        <p>Версия 1.0 · Веб-симулятор</p>
      </div>
      <div class="setting-group">
        <h3>Об этом симуляторе</h3>
        <p>XZ OS — независимый учебный проект, вдохновлённый интерфейсом macOS. Он не связан с Apple и не эмулирует операционную систему.</p>
      </div>
    `;
  }
  return `
    <h2>Общие</h2>
    <div class="setting-group">
      <h3>XZ OS</h3>
      <p>Версия 1.0<br>Веб-симулятор рабочего стола</p>
      <button class="new-folder-button" data-action="check-updates" style="margin-top:12px">Проверить обновления</button>
    </div>
    <div class="setting-group">
      <h3>Хранилище</h3>
      <p>Доступно примерно 128 ГБ из 256 ГБ</p>
    </div>
  `;
}

function renderSettings() {
  return `
    <div class="settings-layout">
      <aside class="settings-sidebar">
        <h3>Настройки</h3>
        ${settingsNavigation()}
      </aside>
      <div class="settings-content">${settingsContent()}</div>
    </div>
  `;
}

function runTerminal(command) {
  const trimmed = command.trim();
  const [name, ...args] = trimmed.split(/\s+/);
  let output = "";
  if (!trimmed) output = "";
  else if (name === "help") output = "Доступные команды:\n  help          показать эту справку\n  about         информация о XZ OS\n  date          текущая дата и время\n  echo <текст>  вывести текст\n  ls            показать файлы\n  open <app>    открыть приложение\n  clear         очистить Terminal";
  else if (name === "about") output = "XZ OS 1.0 — симулятор рабочего стола на HTML, CSS и JavaScript.";
  else if (name === "date") output = new Date().toString();
  else if (name === "echo") output = args.join(" ");
  else if (name === "ls") output = (fileSystem[state.finderFolder] || []).map((file) => file.name).join("  ");
  else if (name === "whoami") output = "xz";
  else if (name === "open") {
    const appId = args[0]?.toLowerCase();
    if (apps[appId]) {
      openApp(appId);
      output = `Открываю ${apps[appId].title}`;
    } else output = `Неизвестное приложение: ${args[0] || ""}`;
  } else if (name === "clear") {
    state.terminalOutput = "";
    updateTerminal();
    return;
  } else if (name === "neofetch") {
    output = "        xz@macbook\n        ------------\n        OS: XZ OS 1.0\n        Host: Web Browser\n        Shell: xz-sh\n        Theme: " + (document.body.classList.contains("dark") ? "Dark" : "Light");
  } else output = `command not found: ${name}`;
  state.terminalOutput += `${state.terminalOutput ? "\n" : ""}xz@macbook ~ % ${trimmed}\n${output}`;
  updateTerminal();
}

function updateTerminal() {
  const windowState = state.windows.get("terminal");
  if (!windowState) return;
  const output = $(".terminal-output", windowState.el);
  output.textContent = state.terminalOutput;
  output.scrollTop = output.scrollHeight;
}

function openLaunchpad() {
  closeSpotlight();
  closeDropdown();
  closeControlCenter();
  launchpad.classList.remove("hidden");
  launchpadSearchInput.value = "";
  renderLaunchpad();
  launchpadSearchInput.focus();
}

function closeLaunchpad() {
  launchpad.classList.add("hidden");
}

function renderLaunchpad(query = "") {
  const normalized = query.trim().toLowerCase();
  const entries = Object.entries(apps).filter(([, app]) => app.title.toLowerCase().includes(normalized));
  launchpadGrid.innerHTML = entries.length ? entries.map(([id, app]) => `
    <button class="launchpad-app" data-open="${id}">${icon(app.icon)}<span>${escapeHtml(app.title)}</span></button>
  `).join("") : `<p class="spotlight-empty">Ничего не найдено</p>`;
}

function spotlightEntries() {
  return [
    ...Object.entries(apps).map(([id, app]) => ({
      id,
      title: app.title,
      subtitle: "Приложение",
      icon: app.icon,
      action: () => openApp(id)
    })),
    {
      id: "theme",
      title: "Переключить тему",
      subtitle: "Действие",
      icon: "moon",
      action: () => setTheme(document.body.classList.contains("dark") ? "light" : "dark", true)
    },
    {
      id: "lock",
      title: "Заблокировать экран",
      subtitle: "Действие",
      icon: "lock",
      action: lockScreen
    },
    {
      id: "launchpad",
      title: "Открыть Launchpad",
      subtitle: "Действие",
      icon: "launchpad",
      action: openLaunchpad
    }
  ];
}

function openSpotlight() {
  closeLaunchpad();
  closeDropdown();
  closeControlCenter();
  spotlight.classList.remove("hidden");
  spotlightInput.value = "";
  state.spotlightIndex = 0;
  renderSpotlight();
  spotlightInput.focus();
}

function closeSpotlight() {
  spotlight.classList.add("hidden");
}

function renderSpotlight() {
  const query = spotlightInput.value.trim().toLowerCase();
  state.spotlightItems = spotlightEntries().filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(query));
  state.spotlightIndex = clamp(state.spotlightIndex, 0, Math.max(0, state.spotlightItems.length - 1));
  spotlightResults.innerHTML = state.spotlightItems.length ? state.spotlightItems.map((item, index) => `
    <button class="spotlight-result ${index === state.spotlightIndex ? "selected" : ""}" data-spotlight-index="${index}">
      ${icon(item.icon)}
      <span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small></span>
    </button>
  `).join("") : `<div class="spotlight-empty">Ничего не найдено</div>`;
}

function runSpotlightItem(index) {
  const item = state.spotlightItems[index];
  if (!item) return;
  closeSpotlight();
  item.action();
}

function menuDefinition(name) {
  const definitions = {
    apple: [
      { label: "Об этом Mac", action: () => openApp("settings", { page: "about" }) },
      { label: "Настройки…", action: () => openApp("settings") },
      { separator: true },
      { label: "Заблокировать экран", shortcut: "⌃⌘Q", action: lockScreen },
      { label: "Перезагрузить…", action: restartSystem },
      { label: "Выключить…", action: shutdownSystem, danger: true }
    ],
    file: [
      { label: "Новое окно Finder", action: () => openApp("finder") },
      { label: "Новая папка", action: () => handleAction("new-folder") },
      { separator: true },
      { label: "Закрыть окно", shortcut: "⌘W", action: () => closeWindow(state.activeApp) }
    ],
    edit: [
      { label: "Отменить", shortcut: "⌘Z", action: () => showToast("Действие отменено") },
      { separator: true },
      { label: "Копировать", shortcut: "⌘C", action: () => showToast("Копирование доступно в текстовых полях") },
      { label: "Вставить", shortcut: "⌘V", action: () => showToast("Вставка доступна в текстовых полях") }
    ],
    view: [
      { label: "Launchpad", action: openLaunchpad },
      { label: "Spotlight", shortcut: "⌘K", action: openSpotlight },
      { separator: true },
      { label: "Тёмная тема", action: () => setTheme(document.body.classList.contains("dark") ? "light" : "dark", true) }
    ],
    window: [
      { label: "Свернуть", shortcut: "⌘M", action: () => minimizeWindow(state.activeApp) },
      { label: "Развернуть", action: () => toggleMaximize(state.activeApp) },
      { separator: true },
      ...[...state.windows.keys()].map((appId) => ({ label: apps[appId].title, action: () => focusWindow(appId) }))
    ],
    help: [
      { label: "XZ OS Help", action: () => showToast("Перетаскивайте окна и исследуйте Dock") },
      { label: "Горячие клавиши", action: () => showToast("⌘/Ctrl + K — Spotlight, Escape — закрыть") }
    ]
  };
  return definitions[name] || definitions.apple;
}

function showDropdown(name, anchor) {
  const wasActive = anchor.classList.contains("active");
  closeDropdown();
  closeControlCenter();
  if (wasActive) return;
  state.menuItems = menuDefinition(name);
  dropdownMenu.innerHTML = state.menuItems.map((item, index) => item.separator
    ? `<div class="dropdown-separator"></div>`
    : `<button class="dropdown-item ${item.danger ? "danger" : ""}" data-menu-index="${index}"><span>${escapeHtml(item.label)}</span>${item.shortcut ? `<span>${escapeHtml(item.shortcut)}</span>` : ""}</button>`
  ).join("");
  const rect = anchor.getBoundingClientRect();
  dropdownMenu.style.left = `${clamp(rect.left, 6, Math.max(6, window.innerWidth - 250))}px`;
  dropdownMenu.style.top = `${rect.bottom + 4}px`;
  dropdownMenu.classList.remove("hidden");
  anchor.classList.add("active");
}

function closeDropdown() {
  dropdownMenu.classList.add("hidden");
  $$(".menu-item.active").forEach((item) => item.classList.remove("active"));
}

function toggleControlCenter() {
  const willOpen = controlCenter.classList.contains("hidden");
  closeDropdown();
  closeLaunchpad();
  closeSpotlight();
  controlCenter.classList.toggle("hidden", !willOpen);
  $("#control-center-button").classList.toggle("active", willOpen);
}

function closeControlCenter() {
  controlCenter.classList.add("hidden");
  $("#control-center-button").classList.remove("active");
}

function lockScreen() {
  closeDropdown();
  closeControlCenter();
  closeLaunchpad();
  closeSpotlight();
  updateClock();
  $("#lock-screen").classList.remove("hidden");
}

function restartSystem() {
  window.location.reload();
}

function shutdownSystem() {
  closeDropdown();
  closeControlCenter();
  closeLaunchpad();
  closeSpotlight();
  $("#shutdown-screen").classList.remove("hidden");
}

function bootSystem() {
  const bootScreen = $("#boot-screen");
  clearTimeout(state.bootTimer);
  bootScreen.classList.remove("done");
  state.bootTimer = setTimeout(() => bootScreen.classList.add("done"), 1400);
}

function handleAction(action) {
  if (action === "launchpad") {
    if (launchpad.classList.contains("hidden")) openLaunchpad();
    else closeLaunchpad();
  }
  if (action === "trash") showToast("Корзина пуста");
  if (action === "new-folder") {
    const files = fileSystem[state.finderFolder] || (fileSystem[state.finderFolder] = []);
    const baseName = "Новая папка";
    let name = baseName;
    let number = 2;
    while (files.some((file) => file.name === name)) name = `${baseName} ${number++}`;
    files.push({ name, type: "folder", target: name });
    fileSystem[name] = [];
    state.selectedFile = files.length - 1;
    rerenderApp("finder");
    showToast(`Папка «${name}» создана`);
  }
  if (action === "add-note") {
    const note = { id: Date.now().toString(36), title: "Новая заметка", body: "" };
    state.notes.unshift(note);
    state.currentNoteId = note.id;
    saveNotes();
    rerenderApp("notes");
    $(".note-editor-title", state.windows.get("notes")?.el)?.focus();
  }
  if (action === "delete-note" && state.currentNoteId) {
    state.notes = state.notes.filter((note) => note.id !== state.currentNoteId);
    state.currentNoteId = state.notes[0]?.id;
    saveNotes();
    rerenderApp("notes");
  }
  if (action === "check-updates") showToast("У вас установлена последняя версия XZ OS");
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  if (!target) return;
  if (!target.closest("#dropdown-menu") && !target.closest(".static-menu") && !target.closest("#apple-menu-button") && !target.closest("#active-app-button")) closeDropdown();
  if (!target.closest("#control-center") && !target.closest("#control-center-button")) closeControlCenter();
  const openButton = target.closest("[data-open]");
  if (openButton) {
    openApp(openButton.dataset.open, { folder: openButton.dataset.folder });
    return;
  }
  const folderButton = target.closest("[data-folder]");
  if (folderButton) {
    state.finderFolder = folderButton.dataset.folder;
    state.selectedFile = null;
    rerenderApp("finder");
    if (!state.windows.has("finder")) openApp("finder");
    return;
  }
  const noteButton = target.closest("[data-note-id]");
  if (noteButton) {
    state.currentNoteId = noteButton.dataset.noteId;
    rerenderApp("notes");
    return;
  }
  const fileButton = target.closest("[data-file-index]");
  if (fileButton) {
    state.selectedFile = Number(fileButton.dataset.fileIndex);
    $$(".file-item", windowsLayer).forEach((item) => item.classList.toggle("selected", item === fileButton));
    return;
  }
  const settingsButton = target.closest("[data-settings-page]");
  if (settingsButton) {
    state.settingsPage = settingsButton.dataset.settingsPage;
    rerenderApp("settings");
    return;
  }
  const themeButton = target.closest("[data-theme]");
  if (themeButton) {
    setTheme(themeButton.dataset.theme, true);
    return;
  }
  const wallpaperButton = target.closest("[data-wallpaper]");
  if (wallpaperButton) {
    setWallpaper(wallpaperButton.dataset.wallpaper, true);
    return;
  }
  const spotlightButton = target.closest("[data-spotlight-index]");
  if (spotlightButton) {
    runSpotlightItem(Number(spotlightButton.dataset.spotlightIndex));
    return;
  }
  const actionButton = target.closest("[data-action]");
  if (actionButton) {
    handleAction(actionButton.dataset.action);
    return;
  }
});

document.addEventListener("dblclick", (event) => {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  const fileButton = target?.closest("[data-file-index]");
  if (!fileButton) return;
  const file = (fileSystem[state.finderFolder] || [])[Number(fileButton.dataset.fileIndex)];
  if (!file) return;
  if (file.type === "folder") {
    state.finderFolder = file.target;
    state.selectedFile = null;
    rerenderApp("finder");
  } else showToast(`Quick Look: ${file.name}`);
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (target.matches(".note-editor-title")) {
    const note = state.notes.find((item) => item.id === state.currentNoteId);
    if (!note) return;
    note.title = target.value;
    saveNotes();
    const listTitle = $(`[data-note-id="${state.currentNoteId}"] strong`);
    if (listTitle) listTitle.textContent = note.title || "Без названия";
  }
  if (target.matches(".note-editor")) {
    const note = state.notes.find((item) => item.id === state.currentNoteId);
    if (!note) return;
    note.body = target.value;
    saveNotes();
  }
});

document.addEventListener("submit", (event) => {
  if (!event.target.matches(".terminal-form")) return;
  event.preventDefault();
  const input = $(".terminal-input", event.target);
  runTerminal(input.value);
  input.value = "";
  input.focus();
});

dock.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  const appButton = target?.closest("[data-app]");
  if (!appButton) return;
  const appId = appButton.dataset.app;
  const windowState = state.windows.get(appId);
  if (windowState?.minimized) {
    windowState.el.classList.remove("minimized");
    windowState.minimized = false;
    focusWindow(appId);
  } else if (windowState) focusWindow(appId);
  else openApp(appId);
});

$("#apple-menu-button").addEventListener("click", (event) => showDropdown("apple", event.currentTarget));
$("#active-app-button").addEventListener("click", (event) => showDropdown("file", event.currentTarget));
$$(".static-menu").forEach((button) => button.addEventListener("click", (event) => showDropdown(button.dataset.menu, event.currentTarget)));

dropdownMenu.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  const item = target?.closest("[data-menu-index]");
  if (!item) return;
  const definition = state.menuItems[Number(item.dataset.menuIndex)];
  closeDropdown();
  definition?.action?.();
});

$("#control-center-button").addEventListener("click", (event) => {
  event.stopPropagation();
  toggleControlCenter();
});
$("#theme-toggle").addEventListener("click", () => setTheme(document.body.classList.contains("dark") ? "light" : "dark", true));
$("#brightness-slider").addEventListener("input", (event) => {
  desktop.style.setProperty("--brightness-overlay", String((100 - Number(event.target.value)) / 100 * 0.65));
});
$("#volume-slider").addEventListener("change", (event) => showToast(`Громкость: ${event.target.value}%`));
$("#spotlight-button").addEventListener("click", openSpotlight);
$("#clock-button").addEventListener("click", () => showToast(new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" })));
$("#wifi-button").addEventListener("click", () => showToast("Wi-Fi: XZ-net"));
$("#battery-button").addEventListener("click", () => showToast("Аккумулятор: 100%"));
$("#user-button").addEventListener("click", lockScreen);
$("#unlock-button").addEventListener("click", () => $("#lock-screen").classList.add("hidden"));
$("#power-button").addEventListener("click", () => {
  $("#shutdown-screen").classList.add("hidden");
  bootSystem();
});

launchpadSearchInput.addEventListener("input", (event) => renderLaunchpad(event.target.value));
spotlightInput.addEventListener("input", () => {
  state.spotlightIndex = 0;
  renderSpotlight();
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (spotlight.classList.contains("hidden")) openSpotlight();
    else closeSpotlight();
    return;
  }
  if (event.key === "Escape") {
    closeDropdown();
    closeControlCenter();
    closeLaunchpad();
    closeSpotlight();
    return;
  }
  if (spotlight.classList.contains("hidden")) return;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.spotlightIndex = (state.spotlightIndex + 1) % Math.max(1, state.spotlightItems.length);
    renderSpotlight();
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    state.spotlightIndex = (state.spotlightIndex - 1 + state.spotlightItems.length) % Math.max(1, state.spotlightItems.length);
    renderSpotlight();
  }
  if (event.key === "Enter") {
    event.preventDefault();
    runSpotlightItem(state.spotlightIndex);
  }
});

try {
  setTheme(localStorage.getItem("xz-theme") || "light");
  setWallpaper(localStorage.getItem("xz-wallpaper") || "one");
} catch (error) {
  setTheme("light");
  setWallpaper("one");
}

renderDock();
updateClock();
setInterval(updateClock, 1000);
bootSystem();
setTimeout(() => openApp("finder"), 1550);
