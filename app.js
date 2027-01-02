"use strict";

const Homey = require("homey");
const { HomeyAPI } = require("homey-api");
const flowConditions = require("./lib/flows/conditions");
const flowActions = require("./lib/flows/actions");
const { getScheduleName, getScheduleReferences, getScheduleDefect } = require("./lib/schedules");
const { sleep, flattenObj, replaceLast, get } = require("./lib/helpers");

const _settingsKey = `${Homey.manifest.id}.settings`;
const externalAppKeyBL = "net.i-dev.betterlogic";
const externalAppKeyFU = "com.flow.utilities";
const externalAppKeyHS = "com.athom.homeyscript";

// Categories the widgets can show
const WIDGET_KEYS = ["BROKEN", "BROKEN_DISABLED", "BROKEN_VARIABLE", "BROKEN_VARIABLE_DISABLED", "BROKEN_SCHEDULES", "DISABLED", "UNUSED_FLOWS", "UNUSED_LOGIC"];

const FORCE_LOGGING = false;
const FORCE_FLOW = false;
const HP23_CHECK = true;
const VARIABLES_PER_FLOW_CHECK = true;

class App extends Homey.App {
  log() {
    if (!FORCE_LOGGING) {
      console.log.bind(this, "[log]").apply(this, arguments);
    }
  }

  error() {
    console.error.bind(this, "[error]").apply(this, arguments);
  }

  // -------------------- INIT ----------------------

  async onInit() {
    this.log(`[onInit] ${this.homey.manifest.id} - ${this.homey.manifest.version} started...`);

    await this.initSettings();

    this._api = await HomeyAPI.createAppAPI({
      homey: this.homey,
      debug: false
    });

    this.interval = 0;
    this._isRunning = false;
    this._hp23 = this.homey.platformVersion === 2;

    this.API_DATA = {};

    await flowConditions.init.bind(this)();
    await flowActions.init.bind(this)();

    // Prevent false positives on startup of the app. When rebooting Homey not all flows are 'working'.
    await this.createTokens();

    this.findFlowDefects(true, true);
  }

  // -------------------- SETTINGS ----------------------

  async initSettings() {
    try {
      let settingsInitialized = false;

      this.homey.settings.getKeys().forEach(async (key) => {
        if (key == _settingsKey) {
          settingsInitialized = true; // Old settings found in Homey settings
        }
      });

      if (settingsInitialized) {
        const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
        if (!("CHECK_BROKEN" in appSettings)) {
          await this.updateSettings({
            CHECK_BROKEN: true,
            CHECK_DISABLED: true,
            CHECK_BROKEN_VARIABLE: true,
            CHECK_UNUSED_FLOWS: true,
            CHECK_UNUSED_LOGIC: true,
            CHECK_FIXED: true,
            CHECK_FIXED_LOGIC: true
          });
        }

        if (!("VARIABLES_PER_FLOW" in appSettings)) {
          await this.updateSettings(
            {
              VARIABLES_PER_FLOW: [],
              FLOW_LOGIC_MAP: []
            },
            false
          );
        }

        if (!("BROKEN_DISABLED" in appSettings)) {
          await this.updateSettings(
            {
              BROKEN_DISABLED: [],
              NOTIFICATION_BROKEN_DISABLED: true,
              CHECK_BROKEN_DISABLED: true
            },
            false
          );
        }

        if (!("BROKEN_VARIABLE_DISABLED" in appSettings)) {
          await this.updateSettings(
            {
              BROKEN_VARIABLE_DISABLED: [],
              NOTIFICATION_BROKEN_VARIABLE_DISABLED: false,
              CHECK_BROKEN_VARIABLE_DISABLED: true
            },
            false
          );
        }

        if (!("BROKEN_SCHEDULES" in appSettings)) {
          await this.updateSettings(
            {
              BROKEN_SCHEDULES: [],
              NOTIFICATION_BROKEN_SCHEDULES: true,
              CHECK_BROKEN_SCHEDULES: true
            },
            false
          );
        }

        if (!("NOTIFICATION_FIXED" in appSettings)) {
          await this.updateSettings(
            {
              NOTIFICATION_FIXED: false,
              NOTIFICATION_FIXED_LOGIC: false
            },
            false
          );
        }

        if (!("HOMEY_ID" in appSettings) || appSettings.HOMEY_ID === "") {
          const homeyCloudId = await this.homey.cloud.getHomeyId();
          await this.updateSettings(
            {
              HOMEY_ID: homeyCloudId
            },
            false
          );
        }

        if (typeof appSettings.INTERVAL_FLOWS === "string") {
          await this.updateSettings({ INTERVAL_FLOWS: Number(appSettings.INTERVAL_FLOWS) }, false);
        }

        if (appSettings.CHECK_ON_STARTUP === true) {
          await this.updateSettings(
            {
              CHECK_ON_STARTUP: false
            },
            false
          );
        }

        this.log(`[InitSettings] - Loading ${_settingsKey}`);
        this.log(`[InitSettings] - Startup Settings:`, { ...appSettings, BROKEN: appSettings.BROKEN.length, BROKEN_DISABLED: appSettings.BROKEN_DISABLED.length, DISABLED: appSettings.DISABLED.length, BROKEN_VARIABLE: appSettings.BROKEN_VARIABLE.length, UNUSED_FLOWS: appSettings.UNUSED_FLOWS.length, UNUSED_LOGIC: appSettings.UNUSED_LOGIC.length, VARIABLES_PER_FLOW: appSettings.VARIABLES_PER_FLOW.length, FLOW_LOGIC_MAP: appSettings.FLOW_LOGIC_MAP.length, FOLDERS: appSettings.FOLDERS.length, FILTERED_FOLDERS: appSettings.FILTERED_FOLDERS.length });
      } else {
        this.log(`[InitSettings] - Initializing ${_settingsKey} with defaults`);
        await this.updateSettings({
          BROKEN: [],
          BROKEN_DISABLED: [],
          DISABLED: [],
          BROKEN_VARIABLE: [],
          BROKEN_VARIABLE_DISABLED: [],
          BROKEN_SCHEDULES: [],
          UNUSED_FLOWS: [],
          UNUSED_LOGIC: [],
          NOTIFICATION_BROKEN: true,
          CHECK_BROKEN: true,
          NOTIFICATION_BROKEN_DISABLED: true,
          CHECK_BROKEN_DISABLED: true,
          NOTIFICATION_DISABLED: false,
          CHECK_DISABLED: true,
          NOTIFICATION_BROKEN_VARIABLE: true,
          CHECK_BROKEN_VARIABLE: true,
          NOTIFICATION_BROKEN_VARIABLE_DISABLED: false,
          CHECK_BROKEN_VARIABLE_DISABLED: true,
          NOTIFICATION_BROKEN_SCHEDULES: true,
          CHECK_BROKEN_SCHEDULES: true,
          NOTIFICATION_UNUSED_FLOWS: false,
          CHECK_UNUSED_FLOWS: true,
          NOTIFICATION_UNUSED_LOGIC: false,
          CHECK_UNUSED_LOGIC: true,
          NOTIFICATION_FIXED: false,
          CHECK_FIXED: true,
          NOTIFICATION_FIXED_LOGIC: false,
          CHECK_FIXED_LOGIC: true,
          INTERVAL_FLOWS: 5,
          INTERVAL_ENABLED: true,
          CHECK_ON_STARTUP: false,
          ALL_FLOWS: 0,
          ALL_VARIABLES: 0,
          ALL_SCREENSAVERS: 0,
          ALL_VARIABLES_OBJ: {},
          VARIABLES_PER_FLOW: [],
          FLOW_LOGIC_MAP: [],
          FOLDERS: [],
          FILTERED_FOLDERS: [],
          HOMEY_ID: ""
        });
      }
    } catch (err) {
      this.error(err);
    }
  }

  async updateSettings(newSettings, checkInterval = true) {
    try {
      if (newSettings == null || typeof newSettings !== "object") {
        throw new Error("Invalid settings object provided to updateSettings");
      }

      const oldSettings = (await this.homey.settings.get(_settingsKey)) || {};
      const updatedSettings = {
        ...oldSettings,
        ...newSettings
      };

      // The settings page used to save it as text, which breaks counting up the interval
      if (updatedSettings.INTERVAL_FLOWS) updatedSettings.INTERVAL_FLOWS = Number(updatedSettings.INTERVAL_FLOWS) || 5;

      await this.homey.settings.set(_settingsKey, updatedSettings);

      if (checkInterval && oldSettings.INTERVAL_FLOWS) {
        const { INTERVAL_ENABLED, INTERVAL_FLOWS } = updatedSettings;

        if (INTERVAL_ENABLED !== oldSettings.INTERVAL_ENABLED || INTERVAL_FLOWS !== oldSettings.INTERVAL_FLOWS) {
          this.log("[updateSettings] - Interval changed", INTERVAL_ENABLED, INTERVAL_FLOWS);
          this.homey.clearInterval(this.onPollInterval);
          if (INTERVAL_ENABLED) this.setFindFlowsInterval(true, INTERVAL_FLOWS);
        }
      }

      return updatedSettings;
    } catch (err) {
      this.error(err);
    }
  }

  // Settings from the settings page. Checks again when it changes what is checked,
  // otherwise it can take a while before e.g. an excluded folder is gone from the results.
  async saveSettings(newSettings) {
    const oldSettings = this.homey.settings.get(_settingsKey) || {};
    const updatedSettings = await this.updateSettings(newSettings);
    if (!updatedSettings) throw new Error("Could not save the settings");

    const isChanged = Object.keys(newSettings)
      .filter((key) => key === "FILTERED_FOLDERS" || key.startsWith("CHECK_"))
      .some((key) => JSON.stringify(newSettings[key]) !== JSON.stringify(oldSettings[key]));

    if (isChanged) {
      // The running check may have used the old settings
      if (this._isChecking) this._checkAgain = true;
      else this.startCheck();
    }

    return { isChecking: !!this._isChecking };
  }

  async createTokens() {
    const appSettings = (await this.homey.settings.get(_settingsKey)) || {};

    this.token_BROKEN = await this.homey.flow.createToken("token_BROKEN", {
      type: "number",
      title: this.homey.__("settings.flows.broken")
    });

    this.token_BROKEN_DISABLED = await this.homey.flow.createToken("token_BROKEN_DISABLED", {
      type: "number",
      title: this.homey.__("settings.flows.broken_disabled")
    });

    this.token_DISABLED = await this.homey.flow.createToken("token_DISABLED", {
      type: "number",
      title: this.homey.__("settings.flows.disabled")
    });

    this.token_BROKEN_VARIABLE = await this.homey.flow.createToken("token_BROKEN_VARIABLE", {
      type: "number",
      title: this.homey.__("settings.flows.broken_variable")
    });

    this.token_BROKEN_VARIABLE_DISABLED = await this.homey.flow.createToken("token_BROKEN_VARIABLE_DISABLED", {
      type: "number",
      title: this.homey.__("settings.flows.broken_variable_disabled")
    });

    this.token_BROKEN_SCHEDULES = await this.homey.flow.createToken("token_BROKEN_SCHEDULES", {
      type: "number",
      title: this.homey.__("settings.flows.broken_schedules")
    });

    this.token_ALL_VARIABLES = await this.homey.flow.createToken("token_ALL_VARIABLES", {
      type: "number",
      title: this.homey.__("settings.all.variables")
    });

    this.token_ALL_FLOWS = await this.homey.flow.createToken("token_ALL_FLOWS", {
      type: "number",
      title: this.homey.__("settings.all.flows")
    });

    this.token_ALL_SCREENSAVERS = await this.homey.flow.createToken("token_ALL_SCREENSAVERS", {
      type: "number",
      title: this.homey.__("settings.all.screensavers")
    });

    this.token_UNUSED_FLOWS = await this.homey.flow.createToken("token_UNUSED_FLOWS", {
      type: "number",
      title: this.homey.__("settings.flows.unused_flows")
    });

    this.token_UNUSED_LOGIC = await this.homey.flow.createToken("token_UNUSED_LOGIC", {
      type: "number",
      title: this.homey.__("settings.flows.unused_logic")
    });

    await this.token_BROKEN.setValue(appSettings.BROKEN.length);
    await this.token_BROKEN_DISABLED.setValue(appSettings.BROKEN_DISABLED.length);
    await this.token_DISABLED.setValue(appSettings.DISABLED.length);
    await this.token_BROKEN_VARIABLE.setValue(appSettings.BROKEN_VARIABLE.length);
    await this.token_BROKEN_VARIABLE_DISABLED.setValue(appSettings.BROKEN_VARIABLE_DISABLED.length);
    await this.token_BROKEN_SCHEDULES.setValue(appSettings.BROKEN_SCHEDULES.length);
    await this.token_ALL_VARIABLES.setValue(appSettings.ALL_VARIABLES);
    await this.token_ALL_FLOWS.setValue(appSettings.ALL_FLOWS);
    await this.token_ALL_SCREENSAVERS.setValue(appSettings.ALL_SCREENSAVERS);
    await this.token_UNUSED_FLOWS.setValue(appSettings.UNUSED_FLOWS.length);
    await this.token_UNUSED_LOGIC.setValue(appSettings.UNUSED_LOGIC.length);
  }

  // -------------------- FUNCTIONS ----------------------

  async setFindFlowsInterval(clear = false, interval = null) {
    const REFRESH_INTERVAL = 1000 * (interval * 60);

    if (clear) {
      this.log(`[onPollInterval] - Clearinterval`);
      this.homey.clearInterval(this.onPollInterval);
    }

    this.interval = 0;
    this.log(`[onPollInterval]`, interval, REFRESH_INTERVAL);
    this.onPollInterval = this.homey.setInterval(this.findFlowDefects.bind(this), REFRESH_INTERVAL);
  }

  // Excluding a folder excludes its subfolders as well
  isFilteredFolder(folderId, filteredFolders) {
    const checked = new Set();

    while (folderId && !checked.has(folderId)) {
      if (filteredFolders.includes(folderId)) return true;
      checked.add(folderId);
      const folder = (this.API_DATA.FOLDERS || []).find(({ id }) => id === folderId);
      folderId = folder && folder.parent;
    }

    return false;
  }

  async setFolders() {
    try {
      await this.updateSettings({ FOLDERS: [...new Set(this.API_DATA.FOLDERS.map((folder) => ({ id: folder.id, name: folder.name })))] });
    } catch (error) {
      this.error("[setFolders]", error);
    }
  }

  async setApiData() {
    this.log(`[setApiData] Setting API_DATA`);
    await this._api.flow.connect();
    await this._api.flowtoken.connect();
    await sleep(2000);

    // A failed call returns an empty list, which would make everything look broken or fixed
    this.failedCalls = new Set();

    // Fill all caches
    this.API_DATA.FLOWTOKENS = Object.values(
      await this._api.flowtoken.getFlowTokens().catch((e) => {
        console.log(e);
        this.failedCalls.add("FLOWTOKENS");
        return {};
      })
    );

    this.API_DATA.FLOWS = Object.values(
      await this._api.flow.getFlows().catch((e) => {
        console.log(e);
        this.failedCalls.add("FLOWS");
        return {};
      })
    );

    this.API_DATA.ADVANCED_FLOWS = Object.values(
      await this._api.flow.getAdvancedFlows().catch((e) => {
        console.log(e);
        return {};
      })
    );

    this.API_DATA.FOLDERS = Object.values(
      await this._api.flow.getFlowFolders().catch((e) => {
        console.log(e);
        // Without the folders, flows in excluded subfolders would show up
        return this.lastFolders || {};
      })
    );
    this.lastFolders = this.API_DATA.FOLDERS;

    this.API_DATA.SCREENSAVERS = this._hp23
      ? []
      : await this._api.ledring.getScreensavers().catch((e) => {
          console.log(e);
          return [];
        });

    this.API_DATA.APPS = Object.values(
      await this._api.apps.getApps().catch((e) => {
        console.log(e);
        return {};
      })
    );

    this.API_DATA.VARIABLES = Object.values(
      await this._api.logic.getVariables().catch((e) => {
        console.log(e);
        return {};
      })
    );

    this.API_DATA.SCHEDULES = await this.getSchedules();

    this.log(`[setApiData] Setting API_DATA - data length:`, Object.keys(this.API_DATA).length);
  }

  // homey-api has no manager for schedules (yet), so call the endpoint directly.
  // Returns null when the schedules are unknown.
  async getSchedules() {
    try {
      const schedules = Object.values((await this._api.call({ method: "GET", path: "/api/manager/schedules/schedule" })) || {});
      this.lastSchedules = schedules;
      return schedules;
    } catch (error) {
      // Homeys without support for schedules end up here as well
      this.log(`[getSchedules] - Schedules not available: `, error.message);
      return null;
    }
  }

  async clearAPIData() {
    this.log(`[clearAPIData] Clearing API_DATA`);
    this.API_DATA = {};
  }

  async findFlowDefects(initial = false, force = false) {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};

      if (initial && !FORCE_LOGGING) {
        this.log(`[findFlowDefects] - Initial wait for Homey to settle`);
        await sleep(15000);
      }

      if (!initial || appSettings.CHECK_ON_STARTUP || FORCE_LOGGING) {
        // The running check already covers this interval
        if (this._isChecking && !force) {
          this.interval = this.interval + appSettings.INTERVAL_FLOWS;
          return;
        }

        this._isChecking = true;
        this.log(`[findFlowDefects] - Starting flow defect check | initial: ${initial} | force: ${force} | interval: ${this.interval}`);

        await this.setApiData();
        await this.setFolders();

        if (this.failedCalls.has("FLOWS")) {
          this.log(`[findFlowDefects] - Flows could not be loaded, skipping flow checks`);
        } else {
          await this.findFlows("BROKEN");
          await this.findFlows("BROKEN_DISABLED");
          await this.findFlows("DISABLED");
          await this.findFlows("UNUSED_FLOWS");
        }

        await this.findBrokenSchedules("BROKEN_SCHEDULES");

        if (!this._isRunning && !initial && (force || this.interval % (appSettings.INTERVAL_FLOWS * 10) === 0)) {
          this.log(`[findFlowDefects] BROKEN_VARIABLE - this.interval: ${this.interval} | force: ${force}`);
          await this.logicChecks();
        }

        if (!this.failedCalls.has("FLOWS")) {
          await this.updateSettings({ LAST_CHECK: Date.now() }, false);
        }

        this.finishCheck();
      }

      if (initial) {
        await sleep(9000);
        // Can be changed in the meantime
        const { INTERVAL_ENABLED, INTERVAL_FLOWS } = this.homey.settings.get(_settingsKey) || {};

        if (INTERVAL_ENABLED) {
          this.log(`[findFlowDefects] - Setting interval on init`);
          await this.setFindFlowsInterval(true, INTERVAL_FLOWS);
        }
      }

      if (!force) this.interval = this.interval + appSettings.INTERVAL_FLOWS;
    } catch (error) {
      this.error(error);
      this.finishCheck();
    }
  }

  // Tell the widgets that there are new results
  async finishCheck() {
    this._isChecking = false;

    try {
      await this.homey.api.realtime("check_finished", null);
    } catch (error) {
      this.error("[finishCheck]", error);
    }

    if (this._checkAgain) {
      this._checkAgain = false;
      this.startCheck();
    }
  }

  // -------------------- WIDGETS ----------------------

  // Starts a check without waiting for it, a check can take longer than a widget may wait
  startCheck() {
    if (!this._isChecking) {
      this._isChecking = true;
      this.findFlowDefects(false, true);
    }

    return this.getWidgetData();
  }

  getWidgetData() {
    const appSettings = this.homey.settings.get(_settingsKey) || {};
    const results = {};

    for (const key of WIDGET_KEYS) {
      // A flow can be listed more than once, e.g. with several broken variables
      const items = new Map((appSettings[key] || []).map((item) => [item.id, item]));
      results[key] = [...items.values()].map(({ id, name, folder, advanced, logicMessage, excluded }) => ({ id, name, folder, advanced, reason: logicMessage, excluded: (excluded || []).length }));
    }

    const variables = appSettings.ALL_VARIABLES_OBJ || {};
    const totals = { flows: appSettings.ALL_FLOWS || 0, screensavers: appSettings.ALL_SCREENSAVERS || 0, variables: appSettings.ALL_VARIABLES || 0 };

    for (const type of ["logic", "device", "app", "bl", "fu", "screensavers"]) {
      totals[`variables_${type}`] = variables[type] || 0;
    }

    return { results, totals, homeyId: appSettings.HOMEY_ID, lastCheck: appSettings.LAST_CHECK || null, isChecking: !!this._isChecking };
  }

  async logicChecks() {
    if (this.failedCalls.has("FLOWS") || this.failedCalls.has("FLOWTOKENS")) {
      this.log(`[logicChecks] - Flows or tokens could not be loaded, skipping logic checks`);
      return;
    }

    this._isRunning = true;
    await this.findLogic("BROKEN_VARIABLE");
    await this.findUnusedLogic("UNUSED_LOGIC");
    await this.clearAPIData();
    this._isRunning = false;
  }

  async findFlows(key) {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
      const flowArray = appSettings[key];

      this.log(`[findFlows] ${key} - FlowArray: `, flowArray);
      let flows = [];

      if (key === "BROKEN" || key === "BROKEN_DISABLED") {
        const enabled = key === "BROKEN";
        const candidates = [...this.API_DATA.FLOWS, ...this.API_DATA.ADVANCED_FLOWS].filter((flow) => !!flow.enabled === enabled);

        for (const flow of candidates) {
          if (await this.isFlowBroken(flow, flowArray)) flows.push(flow);
        }
      } else if (key === "DISABLED") {
        const f = this.API_DATA.FLOWS.filter((flow) => !flow.enabled);
        const af = this.API_DATA.ADVANCED_FLOWS.filter((aflow) => !aflow.enabled);

        flows = [...f, ...af];
      } else if (key === "UNUSED_FLOWS") {
        const allFlows = this.API_DATA.FLOWS;
        const allAFFlows = this.API_DATA.ADVANCED_FLOWS;

        const actions = allFlows.flatMap((f) => f.actions.filter((a) => a.id.includes("homey:manager:flow:programmatic_trigger")).flatMap((b) => b.args.flow.id));
        const AFactions = allAFFlows.flatMap((flow) =>
          Object.values(flow.cards)
            .filter((f) => f.type === "action" && f.id.includes("homey:manager:flow:programmatic_trigger"))
            .flatMap((b) => b.args.flow.id)
        );
        const triggers = allFlows.filter((f) => f.trigger.id.includes("homey:manager:flow:programmatic_trigger") && !actions.includes(f.id) && !AFactions.includes(f.id));
        const AFtriggers = allAFFlows.filter((flow) => Object.values(flow.cards).some((f) => f.type === "trigger" && f.id.includes("homey:manager:flow:programmatic_trigger") && !actions.includes(f.id) && !AFactions.includes(f.id)));

        flows = [...triggers, ...AFtriggers];
      }

      flows = flows
        .filter((f) => f.folder && !this.isFilteredFolder(f.folder, appSettings.FILTERED_FOLDERS))
        .map((f) => {
          const folder = appSettings.FOLDERS.find((t) => t.id === f.folder);
          const folderName = folder ? folder.name : null;

          return { name: f.name, id: f.id, folder: folderName, advanced: "cards" in f };
        });

      if (appSettings[`CHECK_${key}`]) {
        await this.updateSettings({ [key]: [...new Set(flows)] });
        await this[`token_${key}`].setValue(flows.length);
        await this.checkFlowDiff(key, flows, flowArray);
      } else {
        await this.updateSettings({ [key]: [] });
        await this[`token_${key}`].setValue(0);
        await this.checkFlowDiff(key, [], flowArray);
      }
    } catch (error) {
      this.error("[findFlows]", error);
    }
  }

  async isFlowBroken(flow, previousFlows) {
    if (!this._hp23 || !HP23_CHECK) return !!flow.broken;

    try {
      return await flow.isBroken();
    } catch (error) {
      // The check itself failed, so keep the previous result instead of guessing
      this.log(`[isFlowBroken] - Could not check "${flow.name}": `, error.message);
      return previousFlows.some((f) => f.id === flow.id);
    }
  }

  async findBrokenSchedules(key) {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
      const scheduleArray = appSettings[key] || [];
      let brokenSchedules = [];

      if (appSettings[`CHECK_${key}`]) {
        if (!this.API_DATA.SCHEDULES) return;

        const schedules = this.API_DATA.SCHEDULES.filter((s) => !this.isFilteredFolder(s.folder, appSettings.FILTERED_FOLDERS));
        const existing = await this.getExistingItems(schedules);

        brokenSchedules = schedules
          .map((s) => {
            const folder = appSettings.FOLDERS.find((t) => t.id === s.folder);
            return { name: getScheduleName(s), id: s.id, folder: folder ? folder.name : null, logicMessage: getScheduleDefect(s, existing) };
          })
          .filter((s) => s.logicMessage);
      }

      await this.updateSettings({ [key]: brokenSchedules });
      await this[`token_${key}`].setValue(brokenSchedules.length);
      await this.checkFlowDiff(key, brokenSchedules, scheduleArray, false, "Schedule");
    } catch (error) {
      // Includes failed API calls: keep the previous result
      this.error("[findBrokenSchedules]", error);
    }
  }

  // Get the IDs that exist on this Homey, only for the types that are used in the schedules
  async getExistingItems(schedules) {
    const loaders = {
      device: () => this._api.devices.getDevices(),
      variable: () => this._api.logic.getVariables(),
      user: () => this._api.users.getUsers(),
      mood: () => this._api.moods.getMoods(),
      zone: () => this._api.zones.getZones()
    };

    const types = new Set(schedules.flatMap((s) => getScheduleReferences(s).map((r) => r.type)));
    const existing = {};

    for (const type of types) {
      if (loaders[type]) existing[type] = new Set(Object.values(await loaders[type]()).map((item) => item.id));
    }

    return existing;
  }

  async findLogic(key) {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
      const flowArray = appSettings[key];
      const flowTokens = this.API_DATA.FLOWTOKENS;
      const screensavers = this.API_DATA.SCREENSAVERS;

      this.ALL_VARIABLES = 0;
      this.ALL_VARIABLES_OBJ = { logic: 0, device: 0, app: 0, bl: 0, fu: 0, screensavers: 0 };
      this.LOGIC_VARIABLES = [];
      const variablesPerFlowTemp = [];

      this.log(`[findLogic] ${key} - flowArray: `, flowArray);

      const homeyVariables = flowTokens.filter((f) => f.id.includes(`homey:manager:logic`)).map((f) => `homey:manager:logic|${f.id.split("homey:manager:logic:")[1]}`);
      this.log(`[findLogic] ${key} - homeyVariables: `, homeyVariables.length);

      const homeyDevices = flowTokens.filter((f) => f.id.includes(`homey:device`)).map((f) => `${replaceLast(f.id, ":", "|")}`);
      this.log(`[findLogic] ${key} - homeyDevices: `, homeyDevices.length);

      const homeyScreensavers = screensavers.map((f) => f.id);
      this.log(`[findLogic] ${key} - homeyScreensavers: `, homeyScreensavers.length);

      let homeyApps = this.API_DATA.APPS.filter((app) => app.enabled && !app.crashed).map((f) => `homey:app:${f.id}`);

      const homeyAppVariables = flowTokens.filter((f) => f.id.includes(`homey:app`)).map((f) => `${replaceLast(f.id, ":", "|")}`);
      this.log(`[findLogic] ${key} - homeyAppVariables: `, homeyAppVariables.length);

      // -------------APP SPECIFIC -----------------------
      let betterLogic = [];
      let flowUtils = [];

      if (homeyApps.includes(`homey:app:${externalAppKeyBL}`)) {
        betterLogic = await this._api.apps.getAppSetting({ name: "variables", id: externalAppKeyBL }).catch((e) => {
          console.log(e);
          return [];
        });

        if (FORCE_LOGGING) {
          this.log(`[findLogic] ${key} - betterLogic: `, betterLogic);
        }

        betterLogic = betterLogic && betterLogic.length ? betterLogic.map((f) => `homey:app:${externalAppKeyBL}|${f.name}`) : [];
      }

      if (homeyApps.includes(`homey:app:${externalAppKeyFU}`)) {
        let flowUtilsSettings = await this._api.apps.getAppSetting({ name: `${externalAppKeyFU}.settings`, id: externalAppKeyFU }).catch((e) => {
          console.log(e);
          return [];
        });
        const variables = flowUtilsSettings ? flowUtilsSettings.VARIABLES.map((p) => `homey:app:${externalAppKeyFU}|${p}`) : [];
        flowUtils = flowTokens.filter((f) => f.id.includes(`homey:app:${externalAppKeyFU}`)).map((f) => `${replaceLast(f.id, ":", "|")}`);
        flowUtils = [...variables, ...flowUtils, `homey:app:${externalAppKeyFU}|-All variables-`];
      }

      const logicMessages = [];
      const flows = FORCE_FLOW ? [FORCE_FLOW] : [...this.API_DATA.FLOWS, ...this.API_DATA.ADVANCED_FLOWS];

      let filteredFlows = [];
      for (const flow of flows) {
        let logicVariables = [];
        let deviceVariables = [];
        let appVariables = [];
        let blVariables = [];
        let fuVariables = [];
        let screensaverVariables = [];
        let cards = [];

        if (this.isFilteredFolder(flow.folder, appSettings.FILTERED_FOLDERS)) continue; // Skip filtered folders

        if (flow.cards) {
          cards = Object.values(flow.cards);
        } else {
          const { trigger, conditions, actions } = flow;
          cards = [trigger, ...conditions, ...actions];
        }

        for (const card of cards) {
          if (card.droptoken && card.droptoken.includes("homey:manager:logic")) {
            logicVariables.push(card.droptoken);
          } else if (card.droptoken && card.droptoken.includes("homey:device:")) {
            deviceVariables.push(card.droptoken);
          } else if (card.droptoken && card.droptoken.includes(`homey:app:${externalAppKeyBL}`)) {
            blVariables.push(card.droptoken);
          } else if (card.droptoken && card.droptoken.includes(`homey:app:${externalAppKeyFU}`)) {
            fuVariables.push(card.droptoken);
          } else if (card.droptoken && card.droptoken.includes("homey:app:")) {
            appVariables.push(card.droptoken);
          }

          if (card.args) {
            if (card.id && card.id.includes("homey:manager:logic") && card.args.variable && card.args.variable.id) {
              logicVariables.push(`homey:manager:logic|${card.args.variable.id}`);
            } else if (card.ownerUri && card.ownerUri === "homey:manager:logic" && card.args.variable && card.args.variable.id) {
              logicVariables.push(`homey:manager:logic|${card.args.variable.id}`);
            }

            if (card.id && card.id.includes(`homey:app:${externalAppKeyBL}`) && card.args.variable && card.args.variable.name) {
              blVariables.push(`homey:app:${externalAppKeyBL}|${card.args.variable.name}`);
            } else if (card.ownerUri && card.ownerUri === `homey:app:${externalAppKeyBL}` && card.args.variable && card.args.variable.name) {
              blVariables.push(`homey:app:${externalAppKeyBL}|${card.args.variable.name}`);
            }

            if (card.id && card.id.includes(`homey:app:${externalAppKeyFU}`) && card.args.variable && card.args.variable.name) {
              fuVariables.push(`homey:app:${externalAppKeyFU}|${card.args.variable.name}`);
            } else if (card.ownerUri && card.ownerUri === `homey:app:${externalAppKeyFU}` && card.args.variable && card.args.variable.name) {
              fuVariables.push(`homey:app:${externalAppKeyFU}|${card.args.variable.name}`);
            }

            if (card.id && card.id.includes("homey:manager:ledring") && card.args.screensaver && card.args.screensaver.uri && card.args.screensaver.uri !== "homey:manager:ledring") {
              appVariables.push(`${card.args.screensaver.uri}`);
            } else if (card.ownerUri && card.ownerUri === "homey:manager:ledring" && card.args.screensaver && card.args.screensaver.uri && card.args.screensaver.uri !== "homey:manager:ledring") {
              appVariables.push(`${card.args.screensaver.uri}`);
            }

            if (!this._hp23 && card.id && card.id.includes("homey:manager:ledring") && card.args.screensaver && card.args.screensaver.id) {
              screensaverVariables.push(`${card.args.screensaver.id}`);
            } else if (!this._hp23 && card.ownerUri && card.ownerUri === "homey:manager:ledring" && card.args.screensaver && card.args.screensaver.id) {
              screensaverVariables.push(`${card.args.screensaver.id}`);
            }

            let argsArray = (card.args && Object.values(card.args)) || [];
            if (!argsArray || !argsArray.length) continue;

            argsArray = flattenObj(card.args);

            const logicVar = argsArray.filter((arg) => typeof arg === "string" && arg.includes("homey:manager:logic"));
            const logicDevice = argsArray.filter((arg) => typeof arg === "string" && arg.includes("homey:device"));
            const logicApp = argsArray.filter((arg) => typeof arg === "string" && arg.includes("homey:app"));
            const logicBL = argsArray.filter((arg) => typeof arg === "string" && arg.includes(`homey:app:${externalAppKeyBL}`));
            const logicFU = argsArray.filter((arg) => typeof arg === "string" && arg.includes(`homey:app:${externalAppKeyFU}`));

            if (logicVar && logicVar.length) {
              logicVar.forEach((lv) => {
                const match = lv.match(/(?<=\[\[)(.*?)(?=\]\])/g);
                const varArray = match ? match.filter((l) => l.includes("homey:manager:logic")) : [];
                logicVariables = [...logicVariables, ...varArray];
              });
            }

            if (logicDevice && logicDevice.length) {
              logicDevice.forEach((ld) => {
                const match = ld.match(/(?<=\[\[)(.*?)(?=\]\])/g);
                const varArray = match ? match.filter((l) => l.includes("homey:device")) : [];
                deviceVariables = [...deviceVariables, ...varArray];
              });
            }

            if (logicApp && logicApp.length) {
              logicApp.forEach((la) => {
                const match = la.match(/(?<=\[\[)(homey:app:)(.*?)(?=\]\])/g);
                const varArray = match ? match.filter((l) => !l.includes(externalAppKeyBL) & !l.includes(externalAppKeyFU)) : [];
                appVariables = [...appVariables, ...varArray];
              });
            }

            if (logicBL && logicBL.length) {
              logicBL.forEach((lbl) => {
                const match = lbl.match(/(?<=\[\[)(.*?)(?=\]\])/g);
                const varArray = match ? match.filter((l) => l.includes(`homey:app:${externalAppKeyBL}`)) : [];
                blVariables = [...blVariables, ...varArray];
              });
            }

            if (logicFU && logicFU.length) {
              logicFU.forEach((lfu) => {
                const match = lfu.match(/(?<=\[\[)(.*?)(?=\]\])/g);
                const varArray = match ? match.filter((l) => l.includes(`homey:app:${externalAppKeyFU}`)) : [];
                fuVariables = [...fuVariables, ...varArray];
              });
            }
          }
        }

        const variablesLength = logicVariables.length + deviceVariables.length + appVariables.length + blVariables.length + fuVariables.length;

        this.ALL_VARIABLES = this.ALL_VARIABLES + variablesLength;
        this.ALL_VARIABLES_OBJ = {
          logic: this.ALL_VARIABLES_OBJ ? this.ALL_VARIABLES_OBJ.logic + logicVariables.length : logicVariables.length,
          device: this.ALL_VARIABLES_OBJ ? this.ALL_VARIABLES_OBJ.device + deviceVariables.length : deviceVariables.length,
          app: this.ALL_VARIABLES_OBJ ? this.ALL_VARIABLES_OBJ.app + appVariables.length : appVariables.length,
          bl: this.ALL_VARIABLES_OBJ ? this.ALL_VARIABLES_OBJ.bl + blVariables.length : blVariables.length,
          fu: this.ALL_VARIABLES_OBJ ? this.ALL_VARIABLES_OBJ.fu + fuVariables.length : fuVariables.length,
          screensavers: this.ALL_VARIABLES_OBJ ? this.ALL_VARIABLES_OBJ.screensavers + screensaverVariables.length : screensaverVariables.length
        };

        if (variablesLength && VARIABLES_PER_FLOW_CHECK) {
          variablesPerFlowTemp.push({
            flow: { id: flow.id, name: flow.name, folder: flow.folder || "", advanced: "cards" in flow },
            logic: logicVariables,
            device: deviceVariables,
            app: appVariables,
            bl: blVariables,
            fu: fuVariables,
            screensavers: screensaverVariables
          });
        }

        this.LOGIC_VARIABLES = [...this.LOGIC_VARIABLES, ...logicVariables];

        if (FORCE_LOGGING && variablesLength) {
          console.log(`[findLogic] ---------------------START---------------------------`);
          console.log(`[findLogic]`, flow.name);
          if (logicVariables.length) console.log(`[findLogic] ${key} - logicVariables: `, logicVariables);
          if (deviceVariables.length) console.log(`[findLogic] ${key} - deviceVariables: `, deviceVariables);
          if (appVariables.length) console.log(`[findLogic] ${key} - appVariables: `, appVariables);
          if (blVariables.length) console.log(`[findLogic] ${key} - blVariables: `, blVariables);
          if (fuVariables.length) console.log(`[findLogic] ${key} - fuVariables: `, fuVariables);
          if (screensaverVariables.length) console.log(`[findLogic] ${key} - screensaverVariables: `, screensaverVariables);
          console.log(`[findLogic] ---------------------END---------------------------`);
        }

        if (logicVariables.length && logicVariables.some((r) => homeyVariables.indexOf(r) === -1)) {
          logicMessages.push({ id: flow.id, msg: "Logic variable" });
          filteredFlows.push(flow);
        }
        if (deviceVariables.length && deviceVariables.some((r) => homeyDevices.indexOf(r) === -1)) {
          logicMessages.push({ id: flow.id, msg: "Device variable" });
          filteredFlows.push(flow);
        }
        if (screensaverVariables.length && screensaverVariables.some((r) => homeyScreensavers.indexOf(r) === -1)) {
          logicMessages.push({ id: flow.id, msg: "Screensaver missing" });
          filteredFlows.push(flow);
        }
        if (blVariables.length && blVariables.some((r) => betterLogic.indexOf(r) === -1)) {
          logicMessages.push({ id: flow.id, msg: "BetterLogic" });
          filteredFlows.push(flow);
        }
        if (fuVariables.length && fuVariables.some((r) => flowUtils.indexOf(r) === -1)) {
          logicMessages.push({ id: flow.id, msg: "Flow Utillities" });
          filteredFlows.push(flow);
        }
        if (appVariables.length && appVariables.some((r) => homeyAppVariables.indexOf(r) === -1)) {
          logicMessages.push({ id: flow.id, msg: "Broken app" });
          filteredFlows.push(flow);
        }
      }

      filteredFlows = filteredFlows.map((filteredFlow) => {
        const folder = appSettings.FOLDERS.find((t) => t.id === filteredFlow.folder);
        const logicMessage = logicMessages.find((m) => m.id === filteredFlow.id) || "Unknown";
        const folderName = folder ? folder.name : "unknown";

        return { name: filteredFlow.name, id: filteredFlow.id, folder: folderName, advanced: "cards" in filteredFlow, logicMessage: logicMessage.msg };
      });

      await this.token_ALL_FLOWS.setValue(flows.length);
      await this.token_ALL_SCREENSAVERS.setValue(homeyScreensavers.length);
      await this.token_ALL_VARIABLES.setValue(this.ALL_VARIABLES);

      await this.updateSettings({
        ALL_FLOWS: flows.length,
        ALL_SCREENSAVERS: homeyScreensavers.length,
        ALL_VARIABLES: this.ALL_VARIABLES,
        ALL_VARIABLES_OBJ: this.ALL_VARIABLES_OBJ
      });

      await this.saveBrokenVariables(key, filteredFlows, new Set(flows.filter((flow) => !flow.enabled).map((flow) => flow.id)));

      if (VARIABLES_PER_FLOW_CHECK) {
        await this.updateVariablesPerFlow(variablesPerFlowTemp);
      }
    } catch (error) {
      this.error("[findLogic]", error);
    }
  }

  // Splits the flows with a broken variable in enabled (key) and disabled flows (key + _DISABLED)
  async saveBrokenVariables(key, flows, disabledIds) {
    const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
    const keyDisabled = `${key}_DISABLED`;
    const enabled = flows.filter((flow) => !disabledIds.has(flow.id));
    const disabled = flows.filter((flow) => disabledIds.has(flow.id));
    const previousEnabled = appSettings[key] || [];
    const previousDisabled = appSettings[keyDisabled] || [];
    const isIn = (list) => (flow) => list.some(({ id }) => id === flow.id);

    const enabledResult = appSettings[`CHECK_${key}`] ? enabled : [];
    const disabledResult = appSettings[`CHECK_${keyDisabled}`] ? disabled : [];

    await this.updateSettings({ [key]: enabledResult, [keyDisabled]: disabledResult });
    await this[`token_${key}`].setValue(enabledResult.length);
    await this[`token_${keyDisabled}`].setValue(disabledResult.length);

    // A flow that was enabled or disabled isn't fixed. Disabling a flow isn't a new problem either, enabling it is.
    const wasEnabled = previousEnabled.filter((flow) => !isIn(disabled)(flow));
    const wasDisabled = [...previousDisabled.filter((flow) => !isIn(enabled)(flow)), ...previousEnabled.filter(isIn(disabledResult))];
    await this.checkFlowDiff(key, enabledResult, wasEnabled);
    await this.checkFlowDiff(keyDisabled, disabledResult, wasDisabled);
  }

  async findUnusedLogic(key) {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
      const logicArray = appSettings[key];
      const homeyVariables = this.API_DATA.VARIABLES;
      const scheduleVariables = (this.lastSchedules || []).flatMap((s) => getScheduleReferences(s).filter((r) => r.type === "variable")).map((r) => `homey:manager:logic|${r.id}`);
      const logicVariables = [...this.LOGIC_VARIABLES, ...scheduleVariables];

      this.log(`[findUnusedLogic] ${key} - logicArray: `, logicArray);
      let logic = homeyVariables.filter((r) => logicVariables.indexOf(`homey:manager:logic|${r.id}`) === -1);

      // Variables referenced by ID inside a HomeyScript are in use as well
      if (logic.length) {
        const scriptsCode = await this.getHomeyScriptsCode();
        this.log(`[findUnusedLogic] ${key} - homeyScripts: `, scriptsCode.length);

        if (scriptsCode.length) {
          logic = logic.filter((r) => !scriptsCode.some((code) => code.includes(r.id)));
        }
      }

      const excludedFlows = this.getExcludedFlows(appSettings.FILTERED_FOLDERS);
      logic = logic.map((f) => ({ name: f.name, id: f.id, type: f.type, value: f.value, excluded: this.getFlowsWithVariable(excludedFlows, f.id) }));

      if (appSettings[`CHECK_${key}`]) {
        await this.updateSettings({ [key]: [...new Set(logic)] });
        await this[`token_${key}`].setValue(logic.length);
        await this.checkFlowDiff(key, logic, logicArray, true);
      } else if (!appSettings[`CHECK_${key}`]) {
        await this.updateSettings({ [key]: [] });
        await this[`token_${key}`].setValue(0);
        await this.checkFlowDiff(key, [], logicArray, true);
      }

      this.LOGIC_VARIABLES = [];
    } catch (error) {
      this.error("[findUnusedLogic]", error);
    }
  }

  // Flows in excluded folders, with the text to search for variables
  getExcludedFlows(filteredFolders) {
    return [...this.API_DATA.FLOWS, ...this.API_DATA.ADVANCED_FLOWS]
      .filter((flow) => this.isFilteredFolder(flow.folder, filteredFolders))
      .map((flow) => ({
        flow: { id: flow.id, name: flow.name, advanced: "cards" in flow },
        text: JSON.stringify(flow.cards || [flow.trigger, flow.conditions, flow.actions])
      }));
  }

  getFlowsWithVariable(excludedFlows, variableId) {
    return excludedFlows.filter(({ text }) => text.includes(variableId)).map(({ flow }) => flow);
  }

  async getHomeyScriptsCode() {
    try {
      const homeyScript = await this._api.apps.getApp({ id: externalAppKeyHS }).catch(() => null);
      if (!homeyScript) return [];

      const scripts = Object.values((await homeyScript.get({ path: "/script" }).catch(() => null)) || {});
      const scriptsCode = [];

      for (const script of scripts) {
        let code = script.code;

        if (typeof code !== "string" && script.id) {
          const fullScript = await homeyScript.get({ path: `/script/${script.id}` }).catch(() => null);
          code = fullScript && fullScript.code;
        }

        if (typeof code === "string" && code.length) scriptsCode.push(code);
      }

      return scriptsCode;
    } catch (error) {
      this.error("[getHomeyScriptsCode]", error);
      return [];
    }
  }

  async checkFlowDiff(key, flows, flowArray, logic = false, type = "Flow") {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
      let flowDiff = flows.filter(({ id: id1 }) => !flowArray.some(({ id: id2 }) => id2 === id1));
      let flowDiffReverse = flowArray.filter(({ id: id1 }) => !flows.some(({ id: id2 }) => id2 === id1));

      this.log(`[flowDiff] ${key} - flowDiff: `, flowDiff);
      this.log(`[flowDiff] ${key} - flowDiffReverse: `, flowDiffReverse);

      if (flowDiff.length) {
        flowDiff.forEach(async (flow, index) => {
          const logicMessage = flow.logicMessage ? flow.logicMessage : false;
          await this.setNotification(key, flow.name, flow.folder, logic ? "Variable" : type, logicMessage);

          if (index < 10) {
            const folder = flow.folder ? flow.folder : "unknown";
            await this.homey.flow
              .getTriggerCard(`trigger_${key}`)
              .trigger(type === "Schedule" ? { schedule: flow.name, id: flow.id, folder, reason: logicMessage || "" } : { flow: flow.name, id: flow.id, type: key, folder })
              .catch(this.error)
              .then(this.log(`[flowDiff] ${key} - Triggered: "${flow.name} | ${flow.id}"`));
          }
        });
      }

      if (flowDiffReverse.length && logic && appSettings[`CHECK_FIXED_LOGIC`]) {
        flowDiffReverse.forEach(async (logic) => {
          await this.setNotification("FIXED_LOGIC", logic.name, null, "Variable");

          await this.homey.flow
            .getTriggerCard(`trigger_FIXED_LOGIC`)
            .trigger({ logic: logic.name, id: logic.id })
            .catch(this.error)
            .then(this.log(`[flowDiff] FIXED_LOGIC - Triggered: "${logic.name} | ${logic.id}"`));
        });
      } else if (flowDiffReverse.length && appSettings[`CHECK_FIXED`]) {
        flowDiffReverse.forEach(async (flow, index) => {
          if (index < 10) {
            await this.setNotification("FIXED", flow.name, flow.folder, type);

            const folder = flow.folder ? flow.folder : "unknown";
            await this.homey.flow
              .getTriggerCard(`trigger_FIXED`)
              .trigger({ flow: flow.name, id: flow.id, type: key, folder })
              .catch(this.error)
              .then(this.log(`[flowDiff] FIXED - Triggered: "${flow.name} | ${flow.id}"`));
          }
        });
      }
    } catch (error) {
      this.error("[checkFlowDiff]", error);
    }
  }

  async setNotification(key, flow, folderName, type, logicMessage = false) {
    try {
      const appSettings = (await this.homey.settings.get(_settingsKey)) || {};
      if (appSettings[`NOTIFICATION_${key}`]) {
        const folder = folderName ? `| Folder: **${folderName}**` : "";
        const logicMsg = logicMessage ? `| Reason: **${logicMessage}**` : "";
        await this.homey.notifications.createNotification({
          excerpt: `FlowChecker -  Event: ${key} - ${type}: **${flow}** ${folder} ${logicMsg}`
        });
      }
    } catch (error) {
      this.error(error);
    }
  }

  async updateVariablesPerFlow(flowDataArray = []) {
    const { FILTERED_FOLDERS = [] } = this.homey.settings.get(_settingsKey) || {};
    const excludedFlows = this.getExcludedFlows(FILTERED_FOLDERS);
    const tokens = new Map(this.API_DATA.FLOWTOKENS.map((token) => [token.id, token]));
    const flowsPerVariable = new Map();

    this.log(`[updateVariablesPerFlow] - flowDataArray length: ${flowDataArray.length}`);

    const updatedVariablesPerFlow = flowDataArray.map((flowData) => this.mapVariablesToFlow(flowData, tokens));

    for (const { flow, logic } of updatedVariablesPerFlow) {
      for (const { id } of logic) {
        if (!flowsPerVariable.has(id)) flowsPerVariable.set(id, []);
        flowsPerVariable.get(id).push({ id: flow.id, name: flow.name, advanced: flow.advanced });
      }
    }

    const logicMappedToFlow = this.API_DATA.FLOWTOKENS.filter((token) => token.ownerUri === "homey:manager:logic").map((token) => ({
      token: token.title,
      id: token.id,
      type: token.type,
      flows: flowsPerVariable.get(token.id) || [],
      excluded: this.getFlowsWithVariable(excludedFlows, token.id.split(":").pop())
    }));

    await this.updateSettings({
      VARIABLES_PER_FLOW: updatedVariablesPerFlow.sort((a, b) => a.flow.name.localeCompare(b.flow.name)),
      FLOW_LOGIC_MAP: logicMappedToFlow.sort((a, b) => a.token.localeCompare(b.token))
    });
  }

  // tokens: a Map with the Flow tokens by ID
  mapVariablesToFlow(flowData, tokens) {
    const { flow, logic, device, app, bl, fu, screensavers } = flowData;

    const mappedLogic = logic
      .map((l) => {
        const tokenId = l.split("|")[1];
        const token = tokens.get(`homey:manager:logic:${tokenId}`);
        if (token && tokenId) {
          return { name: token.name || token.title, id: token.id, type: token.type };
        } else {
          return null;
        }
      })
      .filter((f) => f !== null);

    const mappedDevice = device
      .map((l) => {
        const token = tokens.get(l.replace("|", ":"));
        if (token) {
          return { name: token.name || token.title, id: token.id, type: token.type };
        } else {
          return null;
        }
      })
      .filter((f) => f !== null);

    const mappedApp = app
      .map((l) => {
        const appId = l.split(":")[2];
        const token = this.API_DATA.APPS.find((t) => t.id === appId);
        if (token) {
          return { name: token.name, id: token.id };
        } else {
          return null;
        }
      })
      .filter((f) => f !== null);

    const mappedBL = bl
      .map((l) => {
        const varName = l.split("|")[1];
        return { name: varName };
      })
      .filter((f) => f !== null);

    const mappedFU = fu
      .map((l) => {
        const varName = l.split("|")[1];
        return { name: varName };
      })
      .filter((f) => f !== null);

    const mappedScreensavers = screensavers
      .map((id) => {
        const screensaver = this.API_DATA.SCREENSAVERS.find((s) => s.id === id);
        if (screensaver) {
          return { name: screensaver.name, id: screensaver.id };
        } else {
          return null;
        }
      })
      .filter((f) => f !== null);

    // make sure logic / device /app variables are unique
    const updatedVariablesPerFlow = {
      flow,
      logic: mappedLogic.filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i),
      device: mappedDevice.filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i),
      app: mappedApp.filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i),
      bl: mappedBL.filter((v, i, a) => a.findIndex((t) => t.name === v.name) === i),
      fu: mappedFU.filter((v, i, a) => a.findIndex((t) => t.name === v.name) === i),
      screensavers: mappedScreensavers.filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i)
    };

    return updatedVariablesPerFlow;
  }
}

module.exports = App;
