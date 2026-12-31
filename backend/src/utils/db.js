const { default: mongoose } = require("mongoose");
require('dotenv').config();
async function dbConnection(){
    try {
      await mongoose.connect(process.env.MONGO_URI)
      console.log('db connected!')
      const { migratePrivileges } = require('../services/privilege.service');
      await migratePrivileges();
    } catch (error) {
        console.log(error);
        dbConnection();
    }
}

module.exports=dbConnection;