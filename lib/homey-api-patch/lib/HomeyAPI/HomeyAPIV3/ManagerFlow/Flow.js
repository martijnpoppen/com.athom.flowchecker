
'use strict';

const Item = require('../Item');
const FlowCheckError = require('./FlowCheckError');

/**
 * @class
 * @hideconstructor
 * @extends HomeyAPIV3.Item
 * @memberof HomeyAPIV3.ManagerFlow
 */
class Flow extends Item {

  /**
   * Check whether this Flow misses one or more {@link FlowCard} or {@link FlowToken}.
   * @returns Promise<Boolean> - A boolean whether this Flow is broken.
   * Rejects when an API call failed, because it's then unknown whether the Flow is broken.
   */
  async isBroken() {
    const managerFlow = this.homey.flow;
    if (!managerFlow.isConnected()) {
      throw new Error('Flow.isBroken requires ManagerFlow to be connected.');
    }

    const managerFlowToken = this.homey.flowtoken;
    if (!managerFlowToken.isConnected()) {
      throw new Error('Flow.isBroken requires ManagerFlowToken to be connected.');
    }

    // Array of local & global Token IDs.
    // For example [ 'foo', 'homey:x:y|abc' ]
    const tokenIds = [];

    const checkToken = async tokenId => {
      // If this is a global Token, fetch all FlowTokens
      if (tokenId.includes('|')) {
        const flowTokens = await FlowCheckError.fetchAll(managerFlowToken.getFlowTokens()); // Fill the cache
        for (const flowTokenId of Object.keys(flowTokens)) {
          tokenIds.push(flowTokenId);
        }

        tokenId = tokenId.replace('|', ':');
      }

      if (!tokenIds.includes(tokenId)) {
        throw new Error(`Missing Token: ${tokenId}`);
      }
    };

    const checkTokens = async card => {
      // Check droptoken
      if (card.droptoken && !tokenIds.includes(card.droptoken)) {
        tokenIds.push(card.droptoken);
      }

      if (card.droptoken) {
        await checkToken(card.droptoken);
      }

      if (typeof card.args === 'object') {
        for (const arg of Object.values(card.args)) {
          if (typeof arg !== 'string') continue;
          // eslint-disable-next-line no-unused-vars
          for (const [tokenMatch, tokenId] of arg.matchAll(/\[\[(.*?)\]\]/g)) {
            await checkToken(tokenId);
          }
        }
      }
    };

    // Check Trigger
    if (this.trigger) {
      try {
        await FlowCheckError.fetchAll(managerFlow.getFlowCardTriggers()); // Fill the cache
        const triggerCard = await FlowCheckError.fetchOne(this.manager.getFlowCardTrigger({ id: this.trigger.id }));

        // Add FlowCardTrigger.tokens to internal tokens cache
        if (triggerCard && triggerCard.tokens) {
          if (Array.isArray(triggerCard.tokens)) {
            for (const token of triggerCard.tokens) {
              if (!token) continue;
              const possibleIds = [token.id, token.uri].filter(Boolean);
              for (const possibleId of possibleIds) {
                if (!tokenIds.includes(possibleId)) {
                  tokenIds.push(possibleId);
                }
              }
            }
          } else if (typeof triggerCard.tokens === 'object') {
            for (const [tokenId, token] of Object.entries(triggerCard.tokens)) {
              if (!tokenIds.includes(tokenId)) {
                tokenIds.push(tokenId);
              }
              if (token && token.id && !tokenIds.includes(token.id)) {
                tokenIds.push(token.id);
              }
            }
          }
        }

        await checkTokens(this.trigger);
      } catch (err) {
        if (err instanceof FlowCheckError) throw err;
        this.__debug(err.message);
        return true;
      }
    }

    // Check Conditions
    if (Array.isArray(this.conditions)) {
      for (const condition of Object.values(this.conditions)) {
        try {
          await FlowCheckError.fetchAll(managerFlow.getFlowCardConditions()); // Fill the cache
          // eslint-disable-next-line no-unused-vars
          const conditionCard = await FlowCheckError.fetchOne(this.manager.getFlowCardCondition({ id: condition.id }));
          await checkTokens(condition);
        } catch (err) {
          if (err instanceof FlowCheckError) throw err;
          this.__debug(err.message);
          return true;
        }
      }
    }

    // Check Actions
    if (Array.isArray(this.actions)) {
      for (const action of Object.values(this.actions)) {
        try {
          await FlowCheckError.fetchAll(managerFlow.getFlowCardActions()); // Fill the cache
          // eslint-disable-next-line no-unused-vars
          const actionCard = await FlowCheckError.fetchOne(this.manager.getFlowCardAction({ id: action.id }));
          await checkTokens(action);
        } catch (err) {
          if (err instanceof FlowCheckError) throw err;
          this.__debug(err.message);
          return true;
        }
      }
    }

    return false;
  }

}

module.exports = Flow;
