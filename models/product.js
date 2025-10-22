const mongoose = require('mongoose')

const productSchema = mongoose.Schema({
    productImage:{
        type: String,
        // required: true
    },
    title: {
        type:String,
        required: true
    },
    author :{
        type: String,
        required: true
    },
    genre: {
        type:String,
        required: true
    },
    description: {
        type:String,
        required: true
    },
    price:{
        type: String,
        required: true
    }

    
});

module.exports = mongoose.model('Product',productSchema)