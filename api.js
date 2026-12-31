module.exports = {
    async settings({ homey, body }){
        return homey.app.updateSettings( body );
    },

    async check({ homey }){
        homey.app.startCheck();
        return true;
    }
};
