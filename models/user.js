const mongoose = require('mongoose')

const userSchema = mongoose.Schema({
    name: {
        type: String,
        required:true,
    },
    email: {
        type:String,
        required:true,
        unique:true
    },
    passwordHash : {
        type:String,
        required:true,
    },
    phone: {
        type: String,
        required:true,
    },
    isAdmin:{
        type:Boolean,
        default:false,
    },
    address :{
        type:String,
        default: ''
    },
    
    zip :{
        type:String,
        default: ''
    },
    cart:[{
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref:'Product'
        },
        quantity:{
            type: Number,
            default: 1
        }
    }]



});

//to make the data fetching more front end friendly
userSchema.virtual('id').get(function(){
    return this._id.toHexString()
})

userSchema.set('toJSON',{
    virtuals : true,
})

module.exports = mongoose.model('User',userSchema)