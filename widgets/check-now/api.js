'use strict';

module.exports = {
  async getData({ homey }) {
    return homey.app.getWidgetData();
  },

  async startCheck({ homey }) {
    return homey.app.startCheck();
  },
};
