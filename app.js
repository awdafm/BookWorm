// importing packages
const express = require('express')
const bodyParser= require('body-parser')
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const session = require('express-session')
const flash = require('connect-flash')
const dotenv = require('dotenv')

dotenv.config();

// creating express object
const app = express()
const PORT = 5000

// connecting mongodb
mongoose.connect(process.env.MONGODB_URI)

// setting ejs as view engine
app.set('view engine','ejs')

// middleware
app.use(bodyParser.urlencoded({extended:true}))

// session+flash
app.use(session({
    secret: 'secretKey',
    resave: false,
    saveUninitialized: true
}))
app.use(flash())


// make flash msgs available in all views
app.use((req,res,next)=>{
    res.locals.user = req.session.user || null;
    res.locals.success_msg = req.flash("success_msg");
    res.locals.error_msg = req.flash("error_msg");
    next();
})
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});
//routes
app.use("",require("./routes/routes"));

//static
app.use(express.static("uploads"));

app.listen(5000,()=>{
    console.log(`server listening on port: ${PORT}`)
})