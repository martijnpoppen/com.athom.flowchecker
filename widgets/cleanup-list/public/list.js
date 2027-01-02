// The same in the problem-list and cleanup-list widgets.
// categories: { key, setting, type, tone, chips, defaultOff }, a chip is a key in the translations.
function createListWidget(Homey, { categories, icon, tone, title, empty }) {
  const settings = Homey.getSettings();
  const visible = categories.filter((category) => (category.defaultOff ? settings[category.setting] === true : settings[category.setting] !== false));
  const maxItems = Math.max(1, Number(settings.maxItems) || 5);
  const list = document.getElementById("list");

  function getUrl({ type, item }, homeyId) {
    if (type === "logic") return null;
    const path = type === "schedule" ? "schedules" : item.advanced ? "advanced-flows" : "flows";
    return `https://my.homey.app/homeys/${homeyId}/automations/${path}/${encodeURIComponent(item.id)}`;
  }

  // One row per flow, schedule or variable, also when it's in more than one category
  function getRows(results, t, counted) {
    const rows = new Map();

    for (const category of visible) {
      for (const item of results[category.key]) {
        if (!rows.has(item.id)) rows.set(item.id, { item, type: category.type, tone: category.tone, chips: [] });
        const { chips } = rows.get(item.id);

        category.chips
          .map((chip) => t(chip))
          .filter((text) => !chips.some((chip) => chip.text === text))
          .forEach((text) => chips.push({ text, tone: category.tone }));
        if (item.excluded) chips.push({ text: counted("excluded", item.excluded), tone: "warn" });
        if (item.reason) chips.push({ text: item.reason, tone: category.chips.length ? "" : category.tone });
      }
    }

    return [...rows.values()];
  }

  function addElement(parent, tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  createWidget(Homey, {
    icon,
    render(data, { t, counted, setBadge, setSummary, getLastCheck }) {
      const rows = getRows(data.results, t, counted);

      if (rows.length) setSummary({ icon, tone, title: counted(title, rows.length), sub: getLastCheck() });
      else if (data.lastCheck) setSummary({ icon: "ok", tone: "ok", title: t(empty), sub: getLastCheck() });
      else setSummary({ icon: "unknown", title: t("never_checked"), sub: "" });

      list.textContent = "";

      for (const row of rows.slice(0, maxItems)) {
        const url = getUrl(row, data.homeyId);
        const el = addElement(list, url ? "button" : "div", "item");
        if (url) el.addEventListener("click", () => Homey.popup(url));

        setBadge(addElement(el, "span", ""), row.type, row.tone);
        const who = addElement(el, "div", "who");
        addElement(who, "div", "name", row.item.name);

        const chips = [...row.chips, ...(row.item.folder ? [{ text: row.item.folder, tone: "" }] : [])];
        const chipList = addElement(who, "div", "chips");
        chips.forEach((chip) => addElement(chipList, "span", `chip ${chip.tone ? `tone-${chip.tone}` : ""}`, chip.text));
      }

      if (rows.length > maxItems) addElement(list, "div", "item sub", t("more", { count: rows.length - maxItems }));
    }
  });
}
