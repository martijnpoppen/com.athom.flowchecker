'use strict';

// Status codes that say something about the connection, not about the Flow Card that was requested.
// Note: Homey's socket errors without a status code arrive as 500, so 500 can also mean 'missing'.
const TRANSIENT_STATUS_CODES = [401, 403, 408, 429, 502, 503, 504];

/**
 * Thrown by `isBroken()` when an API call failed, so it's unknown whether the Flow is broken.
 * See https://github.com/athombv/homey-web-api-issues/issues/53
 */
class FlowCheckError extends Error {

  /**
   * Await a call of which any failure means that the Flow can't be checked.
   */
  static async fetchAll(promise) {
    try {
      return await promise;
    } catch (err) {
      throw new FlowCheckError(err.message);
    }
  }

  /**
   * Await a call for a single Flow Card. A missing card rejects with the original error,
   * a timeout or connection problem rejects with a FlowCheckError.
   */
  static async fetchOne(promise) {
    try {
      return await promise;
    } catch (err) {
      if (err.statusCode === undefined || TRANSIENT_STATUS_CODES.includes(err.statusCode)) {
        throw new FlowCheckError(err.message);
      }

      throw err;
    }
  }

}

module.exports = FlowCheckError;
