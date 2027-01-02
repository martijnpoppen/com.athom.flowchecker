const SETTINGS_KEY = "com.athom.flowchecker.settings";
const MIN_INTERVAL = 3;
const CHECK_TIMEOUT = 3 * 60 * 1000;

// Icons from bootstrap-icons (MIT)
const ICONS = {
  ok: '<path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0m-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z"/>',
  alert: '<path d="M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5m.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2"/>',
  flow: '<path fill-rule="evenodd" d="M6 3.5A1.5 1.5 0 0 1 7.5 2h1A1.5 1.5 0 0 1 10 3.5v1A1.5 1.5 0 0 1 8.5 6v1H11a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-1 0V8h-5v.5a.5.5 0 0 1-1 0v-1A.5.5 0 0 1 5 7h2.5V6A1.5 1.5 0 0 1 6 4.5zm-3 8A1.5 1.5 0 0 1 4.5 10h1A1.5 1.5 0 0 1 7 11.5v1A1.5 1.5 0 0 1 5.5 14h-1A1.5 1.5 0 0 1 3 12.5zm6 0a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1-1.5 1.5h-1A1.5 1.5 0 0 1 9 12.5z"/>',
  schedule: '<path d="M4 .5a.5.5 0 0 0-1 0V1H2a2 2 0 0 0-2 2v1h16V3a2 2 0 0 0-2-2h-1V.5a.5.5 0 0 0-1 0V1H4zM16 14V5H0v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2M9.5 7h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5m3 0h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5M2 10.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm3.5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5"/>',
  logic: '<path d="M2.114 8.063V7.9c1.005-.102 1.497-.615 1.497-1.6V4.503c0-1.094.39-1.538 1.354-1.538h.273V2h-.376C3.25 2 2.49 2.759 2.49 4.352v1.524c0 1.094-.376 1.456-1.49 1.456v1.299c1.114 0 1.49.362 1.49 1.456v1.524c0 1.593.759 2.352 2.372 2.352h.376v-.964h-.273c-.964 0-1.354-.444-1.354-1.538V9.663c0-.984-.492-1.497-1.497-1.6M13.886 7.9v.163c-1.005.103-1.497.616-1.497 1.6v1.798c0 1.094-.39 1.538-1.354 1.538h-.273v.964h.376c1.613 0 2.372-.759 2.372-2.352v-1.524c0-1.094.376-1.456 1.49-1.456V7.332c-1.114 0-1.49-.362-1.49-1.456V4.352C13.51 2.759 12.75 2 11.138 2h-.376v.964h.273c.964 0 1.354.444 1.354 1.538V6.3c0 .984.492 1.497 1.497 1.6"/>',
  unknown: '<path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M5.496 6.033h.825c.138 0 .248-.113.266-.25.09-.656.54-1.134 1.342-1.134.686 0 1.314.343 1.314 1.168 0 .635-.374.927-.965 1.371-.673.489-1.206 1.06-1.168 1.987l.003.217a.25.25 0 0 0 .25.246h.811a.25.25 0 0 0 .25-.25v-.105c0-.718.273-.927 1.01-1.486.609-.463 1.244-.977 1.244-2.056 0-1.511-1.276-2.241-2.673-2.241-1.267 0-2.655.59-2.75 2.286a.237.237 0 0 0 .241.247m2.325 6.443c.61 0 1.029-.394 1.029-.927 0-.552-.42-.94-1.029-.94-.584 0-1.009.388-1.009.94 0 .533.425.927 1.01.927z"/>'
};

// `problem` decides if it counts as a problem in the overview, disabled flows don't
// run so they don't count. `notification` is the default of that setting
const RESULTS = [
  { key: "BROKEN", title: "broken", icon: "flow", tone: "bad", problem: true, notification: true },
  { key: "BROKEN_DISABLED", title: "broken_disabled", icon: "flow", tone: "warn", notification: true },
  { key: "BROKEN_VARIABLE", title: "broken_variable", icon: "logic", tone: "bad", problem: true, notification: true },
  { key: "BROKEN_VARIABLE_DISABLED", title: "broken_variable_disabled", icon: "logic", tone: "warn" },
  { key: "BROKEN_SCHEDULES", title: "broken_schedules", icon: "schedule", tone: "bad", problem: true, notification: true },
  { key: "DISABLED", title: "disabled", icon: "flow", tone: "accent" },
  { key: "UNUSED_FLOWS", title: "unused_flows", icon: "flow", tone: "accent", description: "unused_flows_description" },
  { key: "UNUSED_LOGIC", title: "unused_logic", icon: "logic", tone: "accent" }
];

const VARIABLE_TYPES = ["logic", "device", "app", "bl", "fu", "screensavers"];

// Every row has a CHECK_ and a NOTIFICATION_ setting
const CHECKS = [
  ...RESULTS.map(({ key, title, notification }) => ({ key, label: `settings.flows.${title}`, notification: !!notification })),
  { key: "FIXED", label: "settings.checks.fixed", notification: false },
  { key: "FIXED_LOGIC", label: "settings.checks.fixed_logic", notification: false }
];

const EMPTY_RESULTS = {
  ...Object.fromEntries(RESULTS.map(({ key }) => [key, []])),
  ALL_FLOWS: 0,
  ALL_SCREENSAVERS: 0,
  ALL_VARIABLES: 0,
  ALL_VARIABLES_OBJ: {},
  VARIABLES_PER_FLOW: [],
  FLOW_LOGIC_MAP: [],
  FOLDERS: [],
  FILTERED_FOLDERS: [],
  LAST_CHECK: null
};

let data = null;
// The form as it's stored in Homey, to know if there are unsaved changes
let savedForm = null;
let variablesView = "variable";
let checkTimer = null;
let toastTimer = null;
// Keys of the sections that were opened or closed by the user, to keep them that way after an update
const toggled = new Map();

const $ = (id) => document.getElementById(id);

function onHomeyReady(Homey) {
  const t = (key, tokens) => Homey.__(key, tokens);
  const counted = (key, count) => t(`${key}_${count === 1 ? "one" : "other"}`, { count });

  // -------------------- HELPERS ----------------------

  function add(parent, tag, className = "", text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function setBadge(el, icon, tone) {
    el.classList.remove("fc-tone-ok", "fc-tone-warn", "fc-tone-bad", "fc-tone-accent");
    if (tone) el.classList.add(`fc-tone-${tone}`);
    el.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[icon]}</svg>`;
  }

  function addChip(parent, text, tone) {
    add(parent, "span", `fc-chip ${tone ? `fc-tone-${tone}` : ""}`, text);
  }

  function getUrl(type, { id, advanced }) {
    const path = type === "schedule" ? "schedules" : advanced ? "advanced-flows" : "flows";
    return `https://my.homey.app/homeys/${data.HOMEY_ID}/automations/${path}/${encodeURIComponent(id)}`;
  }

  // A row that opens the flow or schedule
  function addLink(parent, type, item) {
    const link = add(parent, "a", "fc-row");
    link.href = getUrl(type, item);
    link.target = "_blank";
    link.rel = "noopener";
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || typeof Homey.openURL !== "function") return;
      event.preventDefault();
      Homey.openURL(link.href);
    });
    return link;
  }

  function showToast(message, isError = false) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.toggle("fc-error", isError);
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), isError ? 8000 : 3000);
  }

  function showError(error) {
    console.error(error);
    showToast(String((error && error.message) || error), true);
  }

  // The content is only added when the section is open, there can be hundreds of them
  function addSection(parent, { key, open, addSummary, addContent }) {
    const section = add(parent, "details", "fc-card");
    addSummary(add(section, "summary"));
    let content = null;

    const fill = () => {
      if (section.open && !content) addContent((content = add(section, "div")));
    };

    section.dataset.key = key;
    section.open = toggled.has(key) ? toggled.get(key) : open;
    fill();
    section.addEventListener("toggle", fill);
    section.querySelector("summary").addEventListener("click", () => toggled.set(key, !section.open));
    return section;
  }

  // A flow can be listed more than once, e.g. with several broken variables
  function getItems(key) {
    const items = new Map();

    for (const item of data[key] || []) {
      if (!items.has(item.id)) items.set(item.id, { ...item, reasons: [] });
      const { reasons } = items.get(item.id);
      if (item.logicMessage && !reasons.includes(item.logicMessage)) reasons.push(item.logicMessage);
    }

    return [...items.values()].sort((a, b) => (a.folder || "").localeCompare(b.folder || "") || a.name.localeCompare(b.name));
  }

  // -------------------- PAGES ----------------------

  function showPage(id) {
    document.querySelectorAll(".fc-page").forEach((page) => (page.hidden = page.id !== id));
    document.querySelectorAll("#tabs button").forEach((tab) => tab.setAttribute("aria-current", tab.dataset.tab === id));
    window.scrollTo(0, 0);
    document.body.scrollTop = 0;
  }

  function getLastCheck() {
    if (!data.LAST_CHECK) return t("widgets.never_checked");

    const minutes = Math.max(0, Math.round((Date.now() - data.LAST_CHECK) / 60000));
    let time = t("widgets.just_now");
    if (minutes >= 24 * 60) time = new Date(data.LAST_CHECK).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
    else if (minutes >= 60) time = t("widgets.hours_ago", { count: Math.round(minutes / 60) });
    else if (minutes >= 1) time = t("widgets.minutes_ago", { count: minutes });

    return t("widgets.last_check", { time });
  }

  function renderOverview() {
    const problems = new Set(RESULTS.filter((r) => r.problem).flatMap((r) => getItems(r.key).map((item) => item.id))).size;

    $("hero_sub").textContent = getLastCheck();
    if (problems) {
      setBadge($("hero_badge"), "alert", "bad");
      $("hero_title").textContent = counted("widgets.problems", problems);
    } else if (data.LAST_CHECK) {
      setBadge($("hero_badge"), "ok", "ok");
      $("hero_title").textContent = t("widgets.all_good");
    } else {
      setBadge($("hero_badge"), "unknown");
      $("hero_title").textContent = t("widgets.never_checked");
      $("hero_sub").textContent = "";
    }

    const results = $("overview_results");
    results.textContent = "";
    for (const { key, title, icon, tone } of RESULTS) {
      const isOn = data[`CHECK_${key}`] !== false;
      const amount = getItems(key).length;
      const row = add(results, "button", "fc-row");
      row.type = "button";
      setBadge(add(row, "span", "fc-badge"), icon, amount ? tone : null);
      add(row, "span", "fc-who fc-name", t(`settings.flows.${title}`));
      addChip(row, isOn ? amount : t("settings.checks.off"), isOn && amount ? tone : null);
      row.addEventListener("click", () => {
        toggled.set(key, true);
        renderResults();
        showPage("results");
        document.querySelector(`#results [data-key="${key}"]`).scrollIntoView();
      });
    }

    const totals = $("overview_totals");
    totals.textContent = "";
    const addTotal = (key, amount) => {
      const row = add(totals, "div", `fc-row fc-stat ${key.includes("_") ? "fc-nested" : ""}`);
      // The dashes are used to indent the text in other places
      add(row, "span", "fc-who", t(`settings.all.${key}`).replace(/^-+ */, ""));
      add(row, "b", "", amount || 0);
    };
    addTotal("flows", data.ALL_FLOWS);
    addTotal("screensavers", data.ALL_SCREENSAVERS);
    addTotal("variables", data.ALL_VARIABLES);
    VARIABLE_TYPES.forEach((type) => addTotal(`variables_${type}`, (data.ALL_VARIABLES_OBJ || {})[type]));
  }

  function renderResults() {
    const page = $("results");
    page.textContent = "";

    for (const { key, title, icon, tone, description, problem } of RESULTS) {
      const items = getItems(key);
      const isOn = data[`CHECK_${key}`] !== false;

      addSection(page, {
        key,
        open: !!problem && items.length > 0,
        addSummary(summary) {
          setBadge(add(summary, "span", "fc-badge"), icon, items.length ? tone : null);
          const who = add(summary, "span", "fc-who");
          add(who, "span", "fc-name", t(`settings.flows.${title}`));
          if (description) add(who, "span", "fc-sub", t(`settings.flows.${description}`));
          addChip(summary, isOn ? items.length : t("settings.checks.off"), isOn && items.length ? tone : null);
        },
        addContent(content) {
          if (!items.length) add(content, "div", "fc-row fc-stat", t("settings.general.none"));

          for (const item of items) {
            const type = key === "BROKEN_SCHEDULES" ? "schedule" : "flow";
            const row = key === "UNUSED_LOGIC" ? add(content, "div", "fc-row") : addLink(content, type, item);
            const who = add(row, "div", "fc-who");
            add(who, "div", "", item.name);

            const chips = [...item.reasons.map((reason) => [reason, tone]), ...(item.folder ? [[item.folder]] : []), ...(key === "UNUSED_LOGIC" && item.type ? [[item.type]] : [])];
            if (item.excluded && item.excluded.length) chips.unshift([counted("widgets.excluded", item.excluded.length), "warn"]);
            if (chips.length) {
              const chipList = add(who, "div", "fc-chips");
              chips.forEach(([text, chipTone]) => addChip(chipList, text, chipTone));
            }
          }
        }
      });
    }
  }

  function renderVariables() {
    const list = $("variables_list");
    const search = $("search").value.trim().toLowerCase();
    const matches = (...names) => !search || names.some((name) => String(name || "").toLowerCase().includes(search));
    let amount = 0;

    list.textContent = "";
    document.querySelectorAll("#variables_view button").forEach((button) => button.setAttribute("aria-current", button.dataset.view === variablesView));

    const addEntry = (key, icon, name, chips, addContent) => {
      amount += 1;
      addSection(list, {
        key,
        open: false,
        addSummary(summary) {
          setBadge(add(summary, "span", "fc-badge"), icon);
          const who = add(summary, "div", "fc-who");
          add(who, "div", "fc-name", name);
          const chipList = add(who, "div", "fc-chips");
          chips.forEach((chip) => addChip(chipList, chip));
        },
        addContent
      });
    };

    if (variablesView === "variable") {
      for (const { id, token, type, flows, excluded = [] } of data.FLOW_LOGIC_MAP || []) {
        if (!matches(token, ...[...flows, ...excluded].map((flow) => flow.name))) continue;

        const chips = [type, counted("settings.variables.flows", flows.length), ...(excluded.length ? [`+${t("settings.variables.excluded", { count: excluded.length })}`] : [])];

        addEntry(`variable:${id || token}`, "logic", token, chips, (content) => {
          if (!flows.length && !excluded.length) add(content, "div", "fc-row fc-stat", t("settings.general.none"));
          [...flows].sort((a, b) => a.name.localeCompare(b.name)).forEach((flow) => add(addLink(content, "flow", flow), "span", "fc-who", flow.name));
          [...excluded]
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach((flow) => {
              const who = add(addLink(content, "flow", flow), "div", "fc-who");
              add(who, "div", "", flow.name);
              addChip(add(who, "div", "fc-chips"), t("settings.variables.excluded_folder"));
            });
        });
      }
    } else {
      for (const entry of data.VARIABLES_PER_FLOW || []) {
        const variables = VARIABLE_TYPES.flatMap((type) => (entry[type] || []).map((variable) => ({ variable, type })));
        if (!matches(entry.flow.name, ...variables.map(({ variable }) => variable.name || variable.id))) continue;

        addEntry(`flow:${entry.flow.id}`, "flow", entry.flow.name, [counted("settings.variables.variables", variables.length)], (content) => {
          add(addLink(content, "flow", entry.flow), "span", "fc-who fc-name", t("settings.variables.open_flow"));

          for (const { variable, type } of variables) {
            const who = add(add(content, "div", "fc-row"), "div", "fc-who");
            add(who, "div", "", variable.name || variable.id);
            const chipList = add(who, "div", "fc-chips");
            addChip(chipList, t(`settings.all.variables_${type}`).replace(/^-+ */, ""));
            if (variable.type) addChip(chipList, variable.type);
          }
        });
      }
    }

    if (!amount) add(add(list, "div", "fc-card"), "div", "fc-row fc-stat", t(search ? "settings.variables.no_results" : "settings.variables.empty"));
  }

  // -------------------- FORM ----------------------

  function createChecks() {
    for (const { key, label } of CHECKS) {
      const row = add($("checks"), "div", "fc-row");
      add(row, "span", "fc-who", t(label));

      for (const [prefix, column] of [["CHECK", "check"], ["NOTIFICATION", "notification"]]) {
        const input = add(add(row, "span", "fc-column"), "input", "fc-switch");
        input.type = "checkbox";
        input.id = `${prefix}_${key}`;
        input.setAttribute("aria-label", `${t(label)}: ${t(`settings.checks.${column}`)}`);
      }
    }
  }

  function getFormFromData() {
    const form = {};
    for (const { key } of CHECKS) {
      form[`CHECK_${key}`] = !!data[`CHECK_${key}`];
      form[`NOTIFICATION_${key}`] = !!data[`NOTIFICATION_${key}`];
    }
    form.INTERVAL_ENABLED = !!data.INTERVAL_ENABLED;
    form.INTERVAL_FLOWS = Number(data.INTERVAL_FLOWS) || 5;
    form.FILTERED_FOLDERS = [...(data.FILTERED_FOLDERS || [])].sort();
    return form;
  }

  function fillForm(form) {
    for (const { key } of CHECKS) {
      $(`CHECK_${key}`).checked = form[`CHECK_${key}`];
      $(`NOTIFICATION_${key}`).checked = form[`NOTIFICATION_${key}`];
    }
    $("interval_enabled").checked = form.INTERVAL_ENABLED;
    $("interval_flows").value = form.INTERVAL_FLOWS;

    const folders = $("folders");
    folders.textContent = "";
    [...(data.FOLDERS || [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach(({ id, name }) => {
        const row = add(folders, "label", "fc-row");
        add(row, "span", "fc-who", name);
        const input = add(row, "input", "fc-switch");
        input.type = "checkbox";
        input.dataset.folder = id;
        input.checked = form.FILTERED_FOLDERS.includes(id);
      });
    if (!folders.children.length) add(folders, "div", "fc-row fc-stat", t("settings.filtered_folders.empty"));

    updateForm();
  }

  function getInterval() {
    const interval = Math.round(Number($("interval_flows").value));
    return interval >= MIN_INTERVAL ? interval : MIN_INTERVAL;
  }

  function readForm() {
    const form = {};
    for (const { key } of CHECKS) {
      form[`CHECK_${key}`] = $(`CHECK_${key}`).checked;
      form[`NOTIFICATION_${key}`] = $(`NOTIFICATION_${key}`).checked;
    }
    form.INTERVAL_ENABLED = $("interval_enabled").checked;
    form.INTERVAL_FLOWS = getInterval();

    // Folders that aren't in the list keep their setting
    const inputs = [...document.querySelectorAll("[data-folder]")];
    const listed = inputs.map((input) => input.dataset.folder);
    form.FILTERED_FOLDERS = [...savedForm.FILTERED_FOLDERS.filter((id) => !listed.includes(id)), ...inputs.filter((input) => input.checked).map((input) => input.dataset.folder)].sort();
    return form;
  }

  function hasChanges() {
    return !!savedForm && JSON.stringify(readForm()) !== JSON.stringify(savedForm);
  }

  function updateForm() {
    for (const { key } of CHECKS) $(`NOTIFICATION_${key}`).disabled = !$(`CHECK_${key}`).checked;
    $("interval_row").hidden = !$("interval_enabled").checked;
    $("interval_hint").textContent = t("settings.interval.hint", { count: getInterval() * 10 });
    $("save_bar").hidden = !hasChanges();
  }

  function put(path, body, callback) {
    Homey.api("PUT", path, body, callback);
  }

  function save() {
    const form = readForm();
    $("save").disabled = true;

    put("/settings", form, (error, result) => {
      $("save").disabled = false;
      if (error) return showError(error);

      data = { ...data, ...form };
      savedForm = form;
      $("interval_flows").value = form.INTERVAL_FLOWS;
      updateForm();
      render();
      if (result && result.isChecking) setChecking(true);
      showToast(t("settings.general.saved"));
    });
  }

  async function reset() {
    try {
      if (!(await Homey.confirm(t("settings.reset.confirm")))) return;

      const defaults = { INTERVAL_ENABLED: true, INTERVAL_FLOWS: 5, CHECK_ON_STARTUP: false, ...EMPTY_RESULTS };
      for (const { key, notification } of CHECKS) {
        defaults[`CHECK_${key}`] = true;
        defaults[`NOTIFICATION_${key}`] = notification;
      }

      put("/settings", defaults, (error, result) => {
        if (error) return showError(error);

        data = { ...data, ...defaults };
        savedForm = getFormFromData();
        fillForm(savedForm);
        render();
        if (result && result.isChecking) setChecking(true);
        showToast(t("settings.reset.done"));
      });
    } catch (error) {
      showError(error);
    }
  }

  // -------------------- CHECK ----------------------

  function setChecking(isChecking) {
    clearTimeout(checkTimer);
    $("check_now").disabled = isChecking;
    $("check_now").textContent = t(isChecking ? "widgets.checking" : "widgets.check_now");
    // In case the event is missed, e.g. because the app restarted
    if (isChecking) checkTimer = setTimeout(() => setChecking(false), CHECK_TIMEOUT);
  }

  function startCheck() {
    setChecking(true);
    put("/check", {}, (error) => {
      if (!error) return;
      setChecking(false);
      showError(error);
    });
  }

  // -------------------- INIT ----------------------

  function render() {
    renderOverview();
    renderResults();
    renderVariables();
  }

  function load() {
    Homey.get(SETTINGS_KEY, (error, newData) => {
      if (error || !newData) return showError(error || t("settings.general.load_error"));

      try {
        // A check saves its results as well, that must not undo changes that aren't saved yet
        const keepForm = hasChanges();
        data = newData;
        if (!keepForm) {
          savedForm = getFormFromData();
          fillForm(savedForm);
        }
        render();
      } catch (e) {
        showError(e);
      }
    });
  }

  createChecks();
  $("search").placeholder = t("settings.variables.search");
  $("search").setAttribute("aria-label", t("settings.variables.search"));
  showPage("overview");

  $("tabs").addEventListener("click", ({ target }) => target.dataset.tab && showPage(target.dataset.tab));
  $("variables_view").addEventListener("click", ({ target }) => {
    if (!target.dataset.view) return;
    variablesView = target.dataset.view;
    if (data) renderVariables();
  });
  $("search").addEventListener("input", () => data && renderVariables());
  $("settings").addEventListener("input", () => savedForm && updateForm());
  $("interval_flows").addEventListener("change", () => ($("interval_flows").value = getInterval()));
  $("save").addEventListener("click", save);
  $("discard").addEventListener("click", () => {
    savedForm = getFormFromData();
    fillForm(savedForm);
  });
  $("reset").addEventListener("click", reset);
  $("check_now").addEventListener("click", startCheck);

  // A check changes the settings several times in a row
  let loadTimer = null;
  Homey.on("settings.set", (key) => {
    if (key !== SETTINGS_KEY) return;
    clearTimeout(loadTimer);
    loadTimer = setTimeout(load, 300);
  });
  Homey.on("check_finished", () => setChecking(false));
  // Keeps 'x min ago' up to date
  setInterval(() => data && renderOverview(), 60000);

  load();
  Homey.ready();
}
