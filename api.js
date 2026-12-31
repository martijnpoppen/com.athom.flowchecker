module.exports = {
    async settings({ homey, body }){
        return homey.app.saveSettings( body );
    },

    async check({ homey }){
        homey.app.startCheck();
        return true;
    }
};
