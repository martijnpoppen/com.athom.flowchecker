// Types that can be the target of a schedule. Without targets such a schedule does nothing.
const TARGET_TYPES = ["device", "user", "variable", "homey"];

const DEFECT_MESSAGES = {
  device: "Device missing",
  variable: "Logic variable missing",
  user: "User missing",
  mood: "Mood missing",
  zone: "Zone missing"
};

const toArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);

// homey:device:<id>:measure_temperature => { type: "device", id: "<id>" }
function parseUri(uri) {
  const [, type, id] = String(uri).split(":");
  return { type, id };
}

function getTargetUris(schedule) {
  if (schedule.targetUris) return schedule.targetUris;

  const [firstEvent] = toArray(schedule.events);
  return Object.keys((firstEvent && firstEvent.state) || {});
}

// Everything a schedule refers to: its targets and the conditions of its events
function getScheduleReferences(schedule) {
  const references = getTargetUris(schedule).map(parseUri);

  for (const event of toArray(schedule.events)) {
    const conditions = event.conditions || {};

    toArray(conditions.capabilities).forEach((c) => references.push(parseUri(c.uri)));
    toArray(conditions.zoneActivity).forEach((z) => references.push({ type: "zone", id: z.zoneId }));
    toArray(conditions.logic).forEach((l) => toArray(l.variables && l.variables.variableIds).forEach((id) => references.push({ type: "variable", id })));
  }

  return references.filter((r) => r.id);
}

// Returns why the schedule is broken, or null when it isn't.
// `existing` holds a Set of IDs per type, types that aren't in there are not checked.
function getScheduleDefect(schedule, existing) {
  const targetType = schedule.target && schedule.target.type;

  if (toArray(schedule.events).length && !getTargetUris(schedule).length && TARGET_TYPES.includes(targetType)) {
    return "No targets";
  }

  const missing = getScheduleReferences(schedule).find((r) => existing[r.type] && !existing[r.type].has(r.id));
  return missing ? DEFECT_MESSAGES[missing.type] : null;
}

// The name of a schedule is optional
function getScheduleName(schedule) {
  if (schedule.name && schedule.name.trim()) return schedule.name;

  const { type, classGroup } = schedule.target || {};
  return `Schedule (${classGroup || type || schedule.id})`;
}

module.exports = { getScheduleReferences, getScheduleDefect, getScheduleName };
