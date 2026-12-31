// Shared by the problem-list and cleanup-list widgets (a widget can only load files from its own public folder).
// Each widget calls initList() with its categories: { key, setting, title, type }
function initList(Homey, categories, emptyText) {
  const settings = Homey.getSettings();
  const list = document.getElementById("list");
  const visible = categories.filter((category) => settings[category.setting] !== false);
  const maxItems = Math.max(1, Number(settings.maxItems) || 5);
  let isReady = false;

  function addElement(parent, tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function getUrl(type, item, homeyId) {
    if (type === "logic") return null;
    const path = type === "schedule" ? "schedules" : item.advanced ? "advanced-flows" : "flows";
    return `https://my.homey.app/homeys/${homeyId}/automations/${path}/${encodeURIComponent(item.id)}`;
  }

  function renderItem(type, item, homeyId) {
    const url = getUrl(type, item, homeyId);
    const row = addElement(list, url ? "button" : "div", "item");
    addElement(row, "span", "name", item.name);

    const details = [item.folder, item.reason].filter(Boolean).join(" · ");
    if (details) addElement(row, "span", "details homey-text-small-light", details);

    if (url) row.addEventListener("click", () => Homey.popup(url));
  }

  function render(data) {
    list.textContent = "";

    for (const { key, title, type } of visible) {
      const items = data.results[key];
      if (!items.length) continue;

      const header = addElement(list, "div", "header");
      addElement(header, "span", "", Homey.__(title));
      addElement(header, "span", "count", items.length);

      items.slice(0, maxItems).forEach((item) => renderItem(type, item, data.homeyId));
      if (items.length > maxItems) addElement(list, "div", "more homey-text-small-light", `+${items.length - maxItems} ${Homey.__("widgets.more")}`);
    }

    if (!list.children.length) addElement(list, "div", "empty", Homey.__(data.lastCheck ? emptyText : "widgets.never_checked"));
  }

  function resize() {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (isReady) return Homey.setHeight(height);
    isReady = true;
    Homey.ready({ height });
  }

  function refresh() {
    return Homey.api("GET", "/", undefined)
      .then(render)
      .catch((error) => {
        console.error(error);
        list.textContent = "";
        addElement(list, "div", "empty", Homey.__("widgets.error"));
      })
      .then(resize);
  }

  Homey.on("check_finished", refresh);
  refresh();
}
