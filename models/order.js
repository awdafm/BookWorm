const mongoose = require('mongoose')

const orderSchema = mongoose.Schema({
    orderItems: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'OrderItem',
        required: true
    }],
    shippingAddress:{
        type: String,
        required: true

    },
    city:{
        type:String,
        required: true
    },
    state: {
        type:String,
        required:true
    },
    phone:{
        type: Number,
        required: true
    },
    status:{
        type:String,
        required:true,
        default: 'Pending'
    },
    totalPrice:{
        type:Number
    },
    user:{
        type: mongoose.Schema.Types.ObjectId,
        ref:'User'
    },
    dateOrdered:{
        type: Date,
        default: Date.now(),
        required: true
    }

   
})

module.exports = mongoose.model('Order',orderSchema)